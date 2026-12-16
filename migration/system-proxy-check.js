// Opt-in check of HTTPS via the actual system settings and a disposable session.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
if (!process.versions.electron) {
  const f = require('./fixture')();
  try {
    fs.writeFileSync(path.join(f.dir,'data','profiles.json'),'[]');
    const child = require('node:child_process').spawnSync(require('electron'),
      [__filename,'--user-data-dir='+path.join(f.dir,'electron')], {
        env:{...process.env,PORTABLE_EXECUTABLE_DIR:f.dir,JOZMOZ_FIXTURE_ROOT:f.dir},
        timeout:45000,windowsHide:true,encoding:'utf8'
      });
    const file=path.join(f.dir,'result.json');
    if(fs.existsSync(file)) console.log(fs.readFileSync(file,'utf8'));
    assert.equal(child.status,0,'Electron network check failed');
  } finally { f.close(); }
} else {
  const {app,session}=require('electron');
  const dir=process.env.JOZMOZ_FIXTURE_ROOT;
  assert.equal(dir,process.env.PORTABLE_EXECUTABLE_DIR);
  assert.equal(path.resolve(app.getPath('userData')),path.join(dir,'electron'));
  app.on('browser-window-created',(_,win)=>win.hide());
  const {profileBridge}=require('../main');
  app.whenReady().then(async()=>{
    const system=session.fromPartition('check-system');
    const capped=session.fromPartition('check-capped');
    const bridge=await profileBridge(null,{download:512,upload:128});
    try {
      await capped.setProxy({mode:'fixed_servers',proxyRules:'http://127.0.0.1:'+bridge.port});
      async function check(s,url){
        try {
          const res=await s.fetch(url,{method:'HEAD',credentials:'omit',redirect:'manual',signal:AbortSignal.timeout(20000)});
          return res.status;
        }catch(e){return e.message.match(/ERR_[A-Z_]+/)?.[0] || e.name;}
      }
      const stats=await Promise.all(['example.com','whoer.net'].map(async host=>{
        const url='https://'+host+'/';
        const type=(await session.defaultSession.resolveProxy(url)).split(' ')[0];
        const [baseline,limited]=await Promise.all([check(system,url),check(capped,url)]);
        return {host,type,baseline,limited};
      }));
      fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(stats));
    }finally{
      bridge.close();
      await Promise.all([system.closeAllConnections(),capped.closeAllConnections()]);
    }
    app.quit();
  }).catch(()=>app.exit(1));
}
