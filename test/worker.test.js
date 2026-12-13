const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fixture = require('../migration/fixture');
const { createWorker, binary } = require('../storage-worker');
const { getProfileStorageInfoCore } = require('../main');
const options = {skip: !fs.existsSync(binary()) && !process.env.REQUIRE_RUST};

test('worker parity for every category, Unicode filenames and queued requests', options, async t => {
  const f = fixture();
  t.after(f.close);
  const paths = ['Default/Cache','Default/Code Cache','Default/GPUCache','Default/Media Cache',
    'Default/DawnGraphiteCache','Default/DawnWebGPUCache','Default/Service Worker/CacheStorage',
    'GrShaderCache','ShaderCache','GraphiteDawnCache','stealth-ext','Default/Extensions','other'];
  paths.forEach((name,i) => f.put('p/'+name+'/فایل'+i,i+1));
  ['Default/Network/Cookies','Default/Network/Cookies-journal','Default/Cookies',
    'Default/Cookies-journal','cookies.staged.json'].forEach((name,i) => f.put('p/'+name,i+2));
  fs.mkdirSync(path.join(f.root,'empty'));
  const worker = createWorker(f.root);
  t.after(() => worker.close());
  const ids = ['p','missing','empty','../','x'.repeat(128),'p','p'];
  assert.deepEqual(await Promise.all(ids.map(worker.info)),ids.map(getProfileStorageInfoCore));
  worker.close();
  assert.equal(worker.closed,true);
});

test('worker blocks redirected profiles and ignores nested junctions', options, async t => {
  const f = fixture();
  t.after(f.close);
  f.put('q/secret',9);
  f.put('p/local',2);
  for (const sub of ['other','p/link']) {
    fs.symlinkSync(path.join(f.root,'q'),path.join(f.root,sub),'junction');
  }
  const worker = createWorker(f.root);
  t.after(() => worker.close());
  assert.equal((await worker.info('other')).error,'SYMLINK_CONTAINMENT_BLOCKED');
  assert.equal((await worker.info('p')).totalBytes,2);
});

test('missing worker and cancellation settle pending reads', async t => {
  const f = fixture();
  t.after(f.close);
  const absent = createWorker(f.root,path.join(f.dir,'missing.exe'));
  await assert.rejects(absent.info('p'), /WORKER_UNAVAILABLE/);
  const worker = createWorker(f.root);
  const pending = worker.info('p');
  worker.close();
  await assert.rejects(pending,/CANCELLED/);
});
