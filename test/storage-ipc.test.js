const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { pathToFileURL } = require('node:url');
const fixture = require('../migration/fixture');

test('storage IPC preserves trusted sender, fallback, lock and cancellation', async t => {
  const f = fixture();
  t.after(f.close);
  const initial = process.env.JOZMOZ_RUST_STORAGE;
  t.after(() => {
    if (initial === undefined) delete process.env.JOZMOZ_RUST_STORAGE;
    else process.env.JOZMOZ_RUST_STORAGE = initial;
  });
  const app = Object.assign(new EventEmitter(), {
    requestSingleInstanceLock: () => true, whenReady: async () => {}, isReady: () => true
  });
  const sender = Object.assign(new EventEmitter(), { setWindowOpenHandler() {} });
  class BrowserWindow extends EventEmitter {
    webContents = sender;
    isDestroyed() { return false; }
    loadFile(file) { sender.mainFrame = {url: pathToFileURL(file).href}; }
  }
  const handlers = new Map();
  const ipcMain = { handle: (name,handler) => handlers.set(name,handler) };
  const moduleId = require.resolve('electron');
  require.cache[moduleId] = {loaded:true, exports:{app,BrowserWindow,ipcMain}};
  const api = require('../main');
  delete require.cache[moduleId];
  await new Promise(resolve => setImmediate(resolve));
  t.after(() => app.emit('before-quit'));
  const invoke = handlers.get('profile:storageInfo');
  const e = { sender, senderFrame:sender.mainFrame };
  f.put('p/Default/Cache/item',128);
  process.env.JOZMOZ_RUST_STORAGE = '0';
  const original = await invoke(e,'p');
  assert.equal(original.cacheBytes,128);
  process.env.JOZMOZ_RUST_STORAGE = '1';
  assert.equal((await invoke({},'p')).error,'UNAUTHORIZED');
  assert.deepEqual(await invoke(e,'p'),original);
  const limits = {download:128,upload:32};
  const created = await handlers.get('profiles:create')(e,{name:'Limit test',bandwidth:limits});
  assert.deepEqual(created.bandwidth,limits);
  const clone = await handlers.get('profiles:clone')(e,created.id);
  assert.deepEqual(clone.bandwidth,limits);
  const next = {download:0,upload:256};
  await handlers.get('profiles:update')(e,created.id,{bandwidth:next});
  assert.deepEqual(api.loadProfiles().find(p=>p.id===created.id).bandwidth,next);
  const exported = api.exportVaultBundleCore('synthetic-fixture');
  assert.equal(exported.ok,true);
  assert.equal(api.importVaultBundleCore('synthetic-fixture',{bundleBase64:exported.bundleBase64,merge:false}).ok,true);
  assert.deepEqual(api.loadProfiles().find(p=>p.id===created.id).bandwidth,next);
  assert.equal(api.setVaultPasswordCore('synthetic-test-password').ok,true);
  const pending = invoke(e,'p');
  api.lockVaultCore();
  assert.equal((await pending).error,'VAULT_LOCKED');
  assert.equal((await invoke(e,'p')).error,'VAULT_LOCKED');
});
