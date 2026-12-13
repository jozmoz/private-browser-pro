// Run via node migration/electron.js. A fresh temporary directory owns both data roots.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fixture = require('./fixture');

if (!process.versions.electron) {
  for (const backend of ['0','1']) {
    const f = fixture();
    try {
      for (let i=0;i<40;i++) f.put('p/Default/Cache/bucket'+(i%5)+'/'+i,128);
      fs.writeFileSync(path.join(f.dir,'data','profiles.json'),'[]');
      const userData = path.join(f.dir,'electron');
      const result = spawnSync(require('electron'), [__filename,'--user-data-dir='+userData], {
        env: { ...process.env, JOZMOZ_RUST_STORAGE: backend, PORTABLE_EXECUTABLE_DIR:f.dir,
          JOZMOZ_FIXTURE_ROOT: f.dir }, timeout: 90000, windowsHide: true, encoding: 'utf8'
      });
      if (result.status !== 0) throw new Error(result.error?.message || result.stderr.slice(-900));
      console.log(fs.readFileSync(path.join(f.dir,'result.json'),'utf8'));
    } finally { f.close(); }
  }
} else {
  const { app } = require('electron');
  const dir = process.env.JOZMOZ_FIXTURE_ROOT;
  assert.equal(dir,process.env.PORTABLE_EXECUTABLE_DIR);
  assert.equal(path.resolve(app.getPath('userData')),path.join(dir,'electron'));
  app.on('browser-window-created', (_,win) => {
    win.hide();
    win.webContents.once('did-finish-load',async () => {
      try {
        const read = () => win.webContents.executeJavaScript("window.api.getProfileStorageInfo('p')");
        const sample = await read();
        assert.equal(sample.cacheBytes,5120);
        await new Promise(resolve => setTimeout(resolve,700));
        const cpu = process.cpuUsage();
        const t = performance.now();
        for (let i=0;i<100;i++) assert.deepEqual(await read(),sample);
        const elapsed = performance.now()-t;
        const usage = process.cpuUsage(cpu);
        const hostPeak = app.getAppMetrics().reduce((total,p) => total+p.memory.peakWorkingSetSize,0);
        const children = spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
          '$w=Get-CimInstance Win32_Process -Filter "ParentProcessId='+process.pid+' AND Name=\'jozmoz-worker.exe\'"; if ($w) {Get-Process -Id $w.ProcessId | Select-Object CPU,PeakWorkingSet64 | ConvertTo-Json -Compress}'],
          {windowsHide:true,encoding:'utf8'});
        assert.equal(children.status,0,children.stderr);
        const worker = children.stdout.trim() ? JSON.parse(children.stdout) : null;
        assert.equal(Boolean(worker),process.env.JOZMOZ_RUST_STORAGE === '1');
        const output = { rust: Boolean(worker), elapsed, peakKiB: hostPeak+(worker?.PeakWorkingSet64||0)/1024,
          hostPeak, mainAndWorkerCpuMs: (usage.user+usage.system)/1000+(worker?.CPU||0)*1000 };
        fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(output));
        app.quit();
      } catch (error) { console.error(error); app.exit(1); }
    });
  });
  require('../main');
}
