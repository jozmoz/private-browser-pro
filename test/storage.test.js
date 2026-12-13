const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const fixture = require('../migration/fixture');
const api = require('../main');

function setup(t) {
  const f = fixture();
  t.after(f.close);
  return f;
}

test('storage distinguishes invalid, missing, empty and populated IDs', t => {
  const f = setup(t);
  const info = api.getProfileStorageInfoCore;
  for (const id of ['../', 'a.b', '', 'a'.repeat(129), 'نام']) {
    assert.deepEqual(info(id), { ok: false, error: 'INVALID_ID' });
  }
  const id = 'a_0-' + 'x'.repeat(124);
  const empty = { ok: true, profileId: id, exists: false, totalBytes: 0,
    cacheBytes: 0, cookiesBytes: 0, extensionsBytes: 0, otherBytes: 0 };
  assert.deepEqual(info(id), empty);
  fs.mkdirSync(path.join(f.root, id));
  assert.deepEqual(info(id), { ...empty, exists: true });
  f.put(id + '/Default/Cache/nested/x', 1);
  f.put(id + '/Default/Media Cache/test', 2);
  f.put(id + '/Default/Network/Cookies', 4);
  f.put(id + '/cookies.staged.json', 8);
  f.put(id + '/stealth-ext/é', 16);
  f.put(id + '/Default/Extensions/y', 32);
  f.put(id + '/Default/Login Data', 64);
  assert.deepEqual(info(id), { ...empty, exists: true, totalBytes: 127,
    cacheBytes: 3, cookiesBytes: 12, extensionsBytes: 48, otherBytes: 64 });
});

test('cache cleanup removes only three allowed folders', t => {
  const f = setup(t);
  const allowed = ['Cache', 'Code Cache', 'GPUCache'].map(n => f.put('p/Default/' + n + '/x', 11));
  const keep = ['Default/Media Cache/x','Default/DawnGraphiteCache/x','Default/DawnWebGPUCache/x',
    'Default/Service Worker/CacheStorage/x','GrShaderCache/x','ShaderCache/x','GraphiteDawnCache/x',
    'Default/Network/Cookies','Default/Login Data','Default/Cookies','cookies.staged.json',
    'Default/Extensions/x'].map(n => f.put('p/' + n, 9));
  assert.deepEqual(api.clearProfileCacheCore('p'), { ok: true, clearedBytes: 33 });
  allowed.forEach(file => assert.equal(fs.existsSync(file), false));
  keep.forEach(file => assert.deepEqual(fs.readFileSync(file), Buffer.alloc(9, 7)));
});

test('cache cleanup refuses a junction before clearing anything', t => {
  const f = setup(t);
  const other = f.put('q/secret', 8);
  const local = f.put('p/Default/Cache/x', 9);
  fs.symlinkSync(path.dirname(other), path.join(f.root,'p/Default/GPUCache'), 'junction');
  assert.deepEqual(api.clearProfileCacheCore('p'),
    { ok: false, clearedBytes: 0, error: 'SYMLINK_CONTAINMENT_BLOCKED' });
  assert.ok(fs.existsSync(other) && fs.existsSync(local));
});

test('failed removals are excluded from the byte count', t => {
  const f = setup(t);
  f.put('p/Default/Cache/x', 9);
  const other = f.put('p/Default/GPUCache/x', 11);
  const original = fs.rmSync;
  const mock = t.mock.method(fs, 'rmSync', (target, ...args) => {
    if (target === path.dirname(other)) throw new Error('locked');
    return original(target, ...args);
  });
  const actual = api.clearProfileCacheCore('p');
  mock.mock.restore();
  assert.deepEqual(actual, { ok: false, clearedBytes: 9, error: 'CACHE_CLEAR_FAILED' });
  assert.ok(fs.existsSync(other));
});
