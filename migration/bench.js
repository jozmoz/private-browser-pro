const fixture = require('./fixture');
const { getProfileStorageInfoCore: original } = require('../main');
const assert = require('node:assert/strict');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const { performance } = require('node:perf_hooks');

if (!isMainThread) {
  parentPort.on('message', ids => parentPort.postMessage(ids.map(original)));
} else {
  run().catch(error => { console.error(error); process.exitCode = 1; });
}

async function run() {
  const f = fixture();
  const ids = Array.from({length: Number(process.argv[2] || 1)}, (_, i) => 'p' + i);
  let worker, native;
  try {
    for (const id of ids) {
      for (let i = 0; i < 40; i++) {
        f.put(id + '/Default/Cache/bucket' + (i%5) + '/' + i, 128);
      }
      f.put(id + '/Default/Network/Cookies', 512);
      f.put(id + '/Default/Extensions/one/manifest.json', 256);
      f.put(id + '/Default/Preferences', 256);
    }
    const expected = ids.map(original);
    const methods = { original: () => ids.map(original) };
    if (process.argv.includes('--compare')) {
      worker = new Worker(__filename);
      methods.thread = () => new Promise(resolve => {
        worker.once('message', resolve);
        worker.postMessage(ids);
      });
      native = require('../storage-worker').createWorker(f.root);
      methods.rust = () => Promise.all(ids.map(id => native.info(id)));
    }
    const samples = {};
    for (const key of Object.keys(methods)) {
      const start = performance.now();
      assert.deepEqual(await methods[key](), expected);
      samples[key] = { firstMs: performance.now()-start, wall: [], delay: [], cpu: [] };
    }
    for (let i = 0; i < 30; i++) {
      const order = Object.keys(methods);
      if (i%2) order.reverse();
      for (const key of order) {
        const s = samples[key];
        const initial = process.cpuUsage();
        const start = performance.now();
        const event = new Promise(resolve => setImmediate(() => resolve(performance.now()-start)));
        const result = await methods[key]();
        s.wall.push(performance.now()-start);
        const cpu = process.cpuUsage(initial);
        s.cpu.push((cpu.user+cpu.system)/1000);
        s.delay.push(await event);
        assert.deepEqual(result, expected);
      }
    }
    const summary = { profiles: ids.length, trials: 30, hostPeakKiB: process.resourceUsage().maxRSS };
    for (const [key,s] of Object.entries(samples)) {
      const quantile = (a,p) => +a.sort((a,b) => a-b)[Math.ceil(p*a.length)-1].toFixed(3);
      summary[key] = { firstMs: +s.firstMs.toFixed(3), medianMs: quantile(s.wall,.5),
        p95Ms: quantile(s.wall,.95), dispatchDelayP95Ms: quantile(s.delay,.95),
        hostCPUmedianMs: quantile(s.cpu,.5) };
    }
    console.log(JSON.stringify(summary));
  } finally {
    if (native) native.close();
    if (worker) await worker.terminate();
    f.close();
  }
}
