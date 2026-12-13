const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const api = require('../main');

function setup(t) {
  const previous = process.env.PORTABLE_EXECUTABLE_DIR;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jozmoz-vault-'));
  process.env.PORTABLE_EXECUTABLE_DIR = dir;
  t.after(() => {
    if (previous === undefined) delete process.env.PORTABLE_EXECUTABLE_DIR;
    else process.env.PORTABLE_EXECUTABLE_DIR = previous;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const data = path.join(dir, 'data');
  fs.mkdirSync(data);
  return data;
}

test('disabling requires successful removal before reporting or auditing success', t => {
  const file = path.join(setup(t), 'vault.json');
  assert.equal(api.getVaultStatusCore().configured, false);
  assert.equal(api.setVaultPasswordCore('test-password').ok, true);
  api.lockVaultCore();
  const remove = fs.rmSync;
  for (const deny of [true, false]) {
    const removal = t.mock.method(fs, 'rmSync', (target, ...args) => {
      if (target !== file) return remove(target, ...args);
      if (deny) throw new Error('simulated sharing violation');
    });
    assert.deepEqual(api.disableVaultCore('test-password'), { ok: false, error: 'VAULT_DISABLE_FAILED' });
    assert.equal(api.isVaultLocked(), true);
    assert.equal(api.listAuditLogsCore({ action: 'vault.disabled' }).length, 0);
    removal.mock.restore();
  }
  assert.equal(api.unlockVaultCore('test-password').ok, true);
  assert.equal(api.disableVaultCore('test-password').ok, true);
  assert.equal(fs.existsSync(file), false);
  assert.equal(api.isVaultLocked(), false);
  assert.equal(api.listAuditLogsCore({ action: 'vault.disabled' }).length, 1);
});

test('unreadable vault records lock even an open session and cannot be overwritten', t => {
  const file = path.join(setup(t), 'vault.json');
  api.setVaultPasswordCore('test-password');
  const original = fs.readFileSync(file);
  for (const invalid of ['{', '{}', '{"salt":"bad","hash":"bad"}']) {
    fs.writeFileSync(file, invalid);
    const status = api.getVaultStatusCore();
    assert.equal(status.configured, true);
    assert.equal(status.locked, true);
    assert.equal(status.error, 'VAULT_UNREADABLE');
    assert.equal(api.isVaultLocked(), true);
    assert.equal(api.unlockVaultCore('test-password').error, 'VAULT_UNREADABLE');
    assert.equal(api.disableVaultCore('test-password').error, 'VAULT_UNREADABLE');
    assert.equal(api.setVaultPasswordCore('replacement').error, 'VAULT_UNREADABLE');
    assert.equal(fs.readFileSync(file, 'utf8'), invalid);
  }
  fs.writeFileSync(file, original);
  assert.equal(api.isVaultLocked(), true);
  assert.equal(api.unlockVaultCore('test-password').ok, true);
  const read = fs.readFileSync;
  const mock = t.mock.method(fs, 'readFileSync', (target, ...args) => {
    if (target === file) throw Object.assign(new Error('Access denied'), { code: 'EACCES' });
    return read(target, ...args);
  });
  assert.equal(api.isVaultLocked(), true);
  assert.equal(api.unlockVaultCore('test-password').error, 'VAULT_UNREADABLE');
  mock.mock.restore();
  assert.equal(api.unlockVaultCore('test-password').ok, true);
});

function lockRenderer(api) {
  const source = fs.readFileSync(path.join(__dirname, '../renderer.js'), 'utf8');
  const elements = {
    workspaceContent: { hidden: true },
    appLockOverlay: { hidden: true },
    appLockError: { hidden: true },
    appLockField: { hidden: false },
    btnAppUnlock: { hidden: false },
    btnShowMasterPassword: {},
    btnRetryVaultStatus: { hidden: true, focus() {} },
    appLockPasswordInput: { type: 'password', value: '', select() {}, focus() {}, setAttribute() {} }
  };
  // Expose the lock-screen handlers only inside this isolated renderer.
  const handlers = 'return { refreshVaultStatus, handleUnlockSubmit, applyLanguage, setMasterPasswordVisible, closeSecurityCenterModal }; })();';
  const ui = vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, handlers), {
    document: {
      readyState: 'loading', documentElement: {}, addEventListener() {},
      getElementById: id => elements[id], querySelectorAll: () => []
    },
    localStorage: { getItem: () => null, setItem() {} },
    window: { api },
    setTimeout() {}
  });
  return { elements, ...ui };
}

test('a failed or malformed vault check keeps the workspace hidden until a valid response', async () => {
  let result;
  const ui = lockRenderer({
    getVaultStatus: async () => {
      if (result === undefined) throw new Error('simulated IPC failure');
      return result;
    }
  });
  const { workspaceContent, appLockOverlay, appLockError, btnRetryVaultStatus, appLockField } = ui.elements;
  for (result of [undefined, null, {}, { configured: true }, { configured: false, locked: true }]) {
    await ui.refreshVaultStatus();
    assert.equal(appLockOverlay.hidden, false);
    assert.equal(workspaceContent.hidden, true);
    assert.equal(btnRetryVaultStatus.hidden, false);
    assert.equal(appLockField.hidden, true);
    assert.match(appLockError.textContent, /check/i);
  }
  result = { configured: false, locked: false };
  await ui.refreshVaultStatus();
  assert.equal(workspaceContent.hidden, false);
  assert.equal(appLockOverlay.hidden, true);
  assert.equal(btnRetryVaultStatus.hidden, true);
  result = { configured: true, locked: true };
  await ui.refreshVaultStatus();
  assert.equal(workspaceContent.hidden, true);
  assert.equal(appLockField.hidden, false);
});

test('closing Security Center clears typed passwords and conceals the API token', () => {
  const ui = lockRenderer({});
  const fields = ['secCurrentPass', 'secNewPass', 'secConfirmPass', 'secDisablePassInput', 'bundleImportPass', 'bundleExportPass', 'bundleExportPassConfirm'];
  for (const id of fields) ui.elements[id] = { value: 'fixture' };
  ui.elements.apiTokenInput = { type: 'text', value: 'fixture' };
  ui.closeSecurityCenterModal();
  assert.ok(fields.every(id => ui.elements[id].value === ''));
  assert.equal(ui.elements.apiTokenInput.type, 'password');
  assert.equal(ui.elements.apiTokenInput.value, '');
});

test('a repaired vault clears the error while the password prompt remains locked', async () => {
  let status = { configured: true, locked: true, error: 'VAULT_UNREADABLE' };
  const { elements, refreshVaultStatus } = lockRenderer({ getVaultStatus: async () => status });
  await refreshVaultStatus();
  assert.equal(elements.appLockError.hidden, false);
  assert.match(elements.appLockError.textContent, /vault\.json/);
  status = { configured: true, locked: true };
  await refreshVaultStatus();
  assert.equal(elements.appLockOverlay.hidden, false);
  assert.equal(elements.appLockField.hidden, false);
  assert.equal(elements.btnRetryVaultStatus.hidden, true);
  assert.equal(elements.appLockError.hidden, true);
  assert.equal(elements.appLockError.textContent, '');
});

test('unlock feedback survives language and status changes until unlock', async () => {
  let response;
  const ui = lockRenderer({
    getVaultStatus: async () => ({ configured: true, locked: true }),
    unlockVault: async () => response,
    getChromiumStatus: async () => ({}),
    listProfiles: async () => []
  });
  const { appLockError: error, appLockPasswordInput: input } = ui.elements;
  await ui.refreshVaultStatus();
  for (const [code, english] of [
    [null, /Please enter your Master Password/],
    ['INVALID_PASSWORD', /Incorrect password/],
    ['LOCKED_OUT', /Too many failed password attempts/]
  ]) {
    input.value = code ? 'fixture' : '';
    response = { ok: false, locked: true, error: code };
    ui.setMasterPasswordVisible(true);
    assert.equal(input.type, 'text');
    ui.handleUnlockSubmit();
    assert.equal(input.type, 'password');
    await new Promise(resolve => setImmediate(resolve));
    assert.match(error.textContent, english);
    ui.applyLanguage('fa');
    assert.equal(error.hidden, false);
    assert.match(error.textContent, /[\u0600-\u06ff]/);
    const translated = error.textContent;
    await ui.refreshVaultStatus();
    assert.equal(error.textContent, translated);
    ui.applyLanguage('en');
    assert.match(error.textContent, english);
  }
  response = { ok: true, locked: false };
  ui.handleUnlockSubmit();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ui.elements.appLockOverlay.hidden, true);
  await ui.refreshVaultStatus();
  assert.equal(error.hidden, true);
  assert.equal(error.textContent, '');
});

function bundleFixture(t) {
  const data = setup(t);
  fs.writeFileSync(path.join(data, 'profiles.json'), JSON.stringify([{ id: 'fixture', name: 'Fixture' }]));
  fs.writeFileSync(path.join(data, 'proxies.json'), JSON.stringify([{ id: 'proxy', host: 'example.invalid', port: 8080 }]));
  const { bundleBase64 } = api.exportVaultBundleCore('test-bundle');
  process.env.PORTABLE_EXECUTABLE_DIR = path.join(data, 'destination');
  const target = path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'data');
  fs.mkdirSync(target, { recursive: true });
  const profiles = path.join(target, 'profiles.json');
  const proxies = path.join(target, 'proxies.json');
  return { profiles, proxies, bundleBase64 };
}

test('bundle import rejects truncated authentication tags before writing any files', t => {
  const { profiles, proxies, bundleBase64 } = bundleFixture(t);
  const envelope = JSON.parse(Buffer.from(bundleBase64, 'base64').toString('utf8'));
  envelope.tag = Buffer.from(envelope.tag, 'base64').subarray(0, 12).toString('base64');
  const result = api.importVaultBundleCore('test-bundle', { envelopeJson: JSON.stringify(envelope) });
  assert.equal(result.error, 'INVALID_BUNDLE_FORMAT');
  assert.equal(fs.existsSync(profiles) || fs.existsSync(proxies), false);
});

test('bundle import checks both destination files before saving either collection', t => {
  const { profiles, proxies, bundleBase64 } = bundleFixture(t);
  for (const file of [profiles, proxies]) {
    for (const [invalid, merge] of [['{}', false], ['{', true], ['{', false]]) {
      const other = file === profiles ? proxies : profiles;
      fs.writeFileSync(file, invalid);
      fs.writeFileSync(other, '[]');
      const result = api.importVaultBundleCore('test-bundle', { bundleBase64, merge });
      assert.deepEqual(result, { ok: false, error: 'DATA_FILE_CORRUPT', importedProfiles: 0, importedProxies: 0 });
      assert.equal(fs.readFileSync(file, 'utf8'), invalid);
      assert.equal(fs.readFileSync(other, 'utf8'), '[]');
      assert.equal(api.listAuditLogsCore({ action: 'vault.bundle_imported' }).length, 0);
    }
  }
  fs.writeFileSync(proxies, '[]');
  const result = api.importVaultBundleCore('test-bundle', { bundleBase64 });
  assert.deepEqual(result, { ok: true, importedProfiles: 1, importedProxies: 1 });
  assert.equal(api.loadProfiles()[0].id, 'fixture');
  assert.equal(api.loadProxies()[0].id, 'proxy');
});

test('bundle import handles either failed save and restores the original files', t => {
  const { profiles, proxies, bundleBase64 } = bundleFixture(t);
  const original = '[ ]\n';
  fs.writeFileSync(profiles, original);
  fs.writeFileSync(proxies, original);
  const rename = fs.renameSync;
  for (const file of [profiles, proxies]) {
    const failure = t.mock.method(fs, 'renameSync', (from, to) => {
      if (to === file) throw new Error('simulated write failure');
      return rename(from, to);
    });
    const result = api.importVaultBundleCore('test-bundle', { bundleBase64 });
    failure.mock.restore();
    assert.deepEqual(result, { ok: false, error: 'IMPORT_WRITE_FAILED', importedProfiles: 0, importedProxies: 0 });
    assert.equal(fs.readFileSync(profiles, 'utf8'), original);
    assert.equal(fs.readFileSync(profiles + '.bak', 'utf8'), original);
    assert.equal(fs.readFileSync(proxies, 'utf8'), original);
    assert.equal(fs.readdirSync(path.dirname(profiles)).some(file => file.endsWith('.tmp')), false);
    assert.equal(api.listAuditLogsCore({ action: 'vault.bundle_imported' }).length, 0);
  }
  assert.equal(api.importVaultBundleCore('test-bundle', { bundleBase64 }).ok, true);
  assert.equal(api.loadProfiles().length, 1);
  assert.equal(api.loadProxies().length, 1);
});

test('a failed rollback reports exactly which bundle data was saved', t => {
  const { profiles, proxies, bundleBase64 } = bundleFixture(t);
  fs.writeFileSync(profiles, '[]');
  fs.writeFileSync(proxies, '[]');
  const rename = fs.renameSync;
  let saved = false;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === proxies || (saved && to === profiles)) throw new Error('simulated disk error');
    if (to === profiles) saved = true;
    return rename(from, to);
  });
  const result = api.importVaultBundleCore('test-bundle', { bundleBase64, merge: false });
  assert.deepEqual(result, { ok: false, error: 'IMPORT_PARTIAL', importedProfiles: 1, importedProxies: 0 });
  assert.equal(api.loadProfiles().length, 1);
  assert.equal(api.loadProxies().length, 0);
  assert.equal(api.listAuditLogsCore({ action: 'vault.bundle_imported' }).length, 0);
});
