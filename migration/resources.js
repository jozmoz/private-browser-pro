const { execFileSync } = require('node:child_process');
const fixture = require('./fixture');
const { getProfileStorageInfoCore } = require('../main');
const { createWorker } = require('../storage-worker');
const assert = require('node:assert/strict');

async function sample(rust) {
  const f = fixture();
  let child;
  try {
    for (let i=0;i<40;i++) f.put('p/Default/Cache/bucket'+(i%5)+'/'+i,128);
    f.put('p/Default/Network/Cookies',512);
    f.put('p/Default/Extensions/one/manifest.json',256);
    f.put('p/Default/Preferences',256);
    if (rust) child = createWorker(f.root);
    const run = () => child ? child.info('p') : getProfileStorageInfoCore('p');
    const expected = getProfileStorageInfoCore('p');
    assert.deepEqual(await run(),expected);
    const before = process.cpuUsage();
    for (let i=0;i<100;i++) assert.deepEqual(await run(),expected);
    const cpu = process.cpuUsage(before);
    const peak = process.resourceUsage().maxRSS;
    // Include worker startup in the worker CPU figure. Sum of peaks is an upper bound.
    const worker = child ? JSON.parse(execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',
      'Get-Process -Id '+child.pid+' | Select-Object CPU,PeakWorkingSet64 | ConvertTo-Json -Compress'],
      { encoding:'utf8', windowsHide:true })) : { CPU:0, PeakWorkingSet64:0 };
    console.log({rust, cpuMs: (cpu.user+cpu.system)/1000+worker.CPU*1000, peakKiB: peak+worker.PeakWorkingSet64/1024 });
  } finally {
    child?.close();
    f.close();
  }
}
sample(process.argv[2] === 'rust').catch(e => { console.error(e); process.exitCode=1; });
