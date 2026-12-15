// Test Chromium's actual proxy stack against a loopback HTTP fixture.
// No external browser profile, DNS or network service is used.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');

if (!process.versions.electron) {
  const f=require('./fixture')();
  try {
    const result=spawnSync(require('electron'),[__filename,'--user-data-dir='+path.join(f.dir,'electron')],{
      timeout:45000,windowsHide:true,encoding:'utf8',
      env:{...process.env,PORTABLE_EXECUTABLE_DIR:f.dir,JOZMOZ_FIXTURE_ROOT:f.dir}
    });
    assert.equal(result.status,0,result.error?.message || result.stderr.slice(-1200));
    console.log(fs.readFileSync(path.join(f.dir,'timings.json'),'utf8'));
  } finally { f.close(); }
} else {
  const electron=require('electron');
  const {app,session}=electron;
  const dir=process.env.JOZMOZ_FIXTURE_ROOT;
  assert.equal(dir,process.env.PORTABLE_EXECUTABLE_DIR);
  assert.equal(path.resolve(app.getPath('userData')),path.join(dir,'electron'));
  const {startRelay}=require('../bandwidth');
  const http=require('node:http');
  const size=128*1024;
  const body=Buffer.alloc(size,42);
  const server=http.createServer(async (req,res)=>{
    if(!req.url.startsWith('http://fixture.invalid/')) return res.writeHead(403).end();
    res.setHeader('Cache-Control','no-store');
    if(req.method==='POST'){
      const chunks=[];
      for await (const part of req) chunks.push(part);
      res.end(Buffer.concat(chunks).equals(body)?'ok':'bad');
    }else res.end(body);
  });
  app.whenReady().then(async()=>{
    const stats=[];
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    try {
      for(const direction of ['download','upload']){
        const relay=await startRelay(server.address().port,{[direction]:128});
        const context=session.fromPartition('private-test-'+direction);
        try {
          await context.setProxy({mode:'fixed_servers',proxyRules:'http://127.0.0.1:'+relay.port});
          const t=performance.now();
          const result=await context.fetch('http://fixture.invalid/'+direction,
            direction==='upload'?{method:'POST',body}:{});
          assert.equal(result.status,200);
          const bytes=Buffer.from(await result.arrayBuffer());
          const ms=performance.now()-t;
          assert.ok(bytes.equals(direction==='upload'?Buffer.from('ok'):body));
          assert.ok(ms>=975 && ms<4500);
          stats.push({direction,bytes:size,KiBPerSecond:128,ms:Math.round(ms)});
        } finally { await context.closeAllConnections(); relay.close(); }
      }
      fs.writeFileSync(path.join(dir,'timings.json'),JSON.stringify(stats));
    } finally {server.close();}
    app.quit();
  }).catch(e=>{console.error(e);app.exit(1);});
}
