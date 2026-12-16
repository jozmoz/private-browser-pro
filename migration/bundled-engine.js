'use strict';
// Run the packaged main and preload through Electron with disposable app and profile roots.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const http = require('node:http');

if (!process.versions.electron) {
  const f = require('./fixture')();
  try {
    const build = process.argv[2] || 'dist/' + require('../package.json').version;
    const resources = path.resolve(build,'win-unpacked','resources');
    const child = spawnSync(require('electron'), [__filename,'--user-data-dir='+path.join(f.dir,'electron')], {
      env:{...process.env, JOZMOZ_FIXTURE_ROOT:f.dir, PORTABLE_EXECUTABLE_DIR:f.dir, JOZMOZ_TEST_RESOURCES:resources},
      windowsHide:true, timeout:60000, encoding:'utf8'
    });
    assert.equal(child.status,0,child.error?.message || child.stderr.slice(-1500));
    console.log(fs.readFileSync(path.join(f.dir,'result.txt'),'utf8'));
  } finally { f.close(); }
} else {
  const {app} = require('electron');
  const root = process.env.JOZMOZ_FIXTURE_ROOT;
  const resources = process.env.JOZMOZ_TEST_RESOURCES;
  assert.equal(process.env.PORTABLE_EXECUTABLE_DIR,root);
  assert.equal(app.getPath('userData'),path.join(root,'electron'));
  app.setPath('appData',root);
  for (const key of ['ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA','APPDATA']) process.env[key] = root;
  Object.defineProperty(process,'resourcesPath',{value:resources});
  const engine = path.join(resources,'chromium');
  const version = fs.readFileSync(path.join(engine,'version.txt'),'utf8').trim();
  let loaded;
  const seen = new Promise(resolve=>{loaded=resolve;});
  const server = http.createServer((req,res)=>{
    res.writeHead(200,{'Content-Type':'text/html'});
    res.end('<title>Offline profile</title><img src="/ready">');
    if (req.url === '/ready') loaded();
  });
  server.listen(0,'127.0.0.1',()=>{
    const profile = {id:'offline', name:'Offline test', saveData:true,
      startupUrl:'http://127.0.0.1:'+server.address().port+'/test'};
    fs.writeFileSync(path.join(root,'data','profiles.json'),JSON.stringify([profile]));
    app.on('browser-window-created',(_,win)=>{
      win.hide();
      win.webContents.once('did-finish-load',async()=>{
        const invoke = expression=>win.webContents.executeJavaScript(expression);
        try {
          const status = await invoke('window.api.getChromiumStatus()');
          assert.equal(status.path,path.join(engine,'chrome.exe'));
          assert.equal(status.fullVersion,version);
          const result = await invoke('window.api.launchProfile("offline")');
          assert.equal(result.ok,true,result.error);
          await Promise.race([seen,new Promise((_,reject)=>setTimeout(()=>reject(Error('Page did not load')),25000))]);
          assert.equal(fs.existsSync(path.join(root,'data','chromium')),false);
          fs.writeFileSync(path.join(root,'result.txt'),'Bundled Chromium '+version+' loaded the loopback page and subresource without Brave or a downloaded engine.');
        } catch(error) {
          console.error(error);
          process.exitCode = 1;
        } finally {
          await invoke('window.api.stopProfile("offline")').catch(()=>{});
          server.close();
          setTimeout(()=>app.quit(),1800);
        }
      });
    });
    require(path.join(resources,'app.asar','main.js'));
  });
}
