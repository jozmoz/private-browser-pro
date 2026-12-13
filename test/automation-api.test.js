const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
// The Node runner has no OS key store. Keep test secrets in process memory.
const secrets = new Map();
const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString(value) {
    const id = require('node:crypto').randomBytes(24);
    secrets.set(id.toString('hex'), value);
    return id;
  },
  decryptString(buffer) { return secrets.get(buffer.toString('hex')); }
};
const electron = require.resolve('electron');
require.cache[electron] = { loaded: true, exports: { app: { isReady: () => true }, safeStorage } };
const api = require('../main');
delete require.cache[electron];

async function setup(t) {
  const previous = process.env.PORTABLE_EXECUTABLE_DIR;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jozmoz-api-'));
  process.env.PORTABLE_EXECUTABLE_DIR = dir;
  t.after(async () => {
    await api.stopAutomationApiServer();
    if (previous === undefined) delete process.env.PORTABLE_EXECUTABLE_DIR;
    else process.env.PORTABLE_EXECUTABLE_DIR = previous;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { port: await freePort(), dir };
}

async function freePort() {
  const probe = http.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}

function request(port, token, chunks = [], headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port, agent: false, timeout: 3000,
      method: 'POST', path: '/api/v1/profiles/test/stop',
      headers: { authorization: 'Bearer ' + token, ...headers }
    }, res => {
      res.resume();
      res.on('error', reject);
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('timeout', () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
    for (const chunk of chunks) req.write(chunk);
    req.end();
  });
}

test('overlapping reconfigurations leave only the last requested port listening', async t => {
  const { port } = await setup(t);
  let next = await freePort();
  while (next === port) next = await freePort();
  const servers = [];
  const create = http.createServer;
  t.mock.method(http, 'createServer', (...args) => {
    const server = create(...args);
    servers.push(server);
    return server;
  });
  t.after(() => {
    for (const server of servers) if (server.listening) server.close();
  });
  const results = await Promise.all([
    api.configureApiCore({ enabled: true, port }),
    api.configureApiCore({ enabled: true, port: next })
  ]);
  assert.equal(results.every(result => result.ok), true);
  assert.deepEqual(servers.filter(s => s.listening).map(s => s.address().port), [next]);
  await api.stopAutomationApiServer();
  assert.equal(servers.some(s => s.listening), false);
});

test('startup exceptions settle the configuration call', { timeout: 3000 }, async t => {
  const { port } = await setup(t);
  t.mock.method(http, 'createServer', () => { throw new Error('simulated startup failure'); });
  const result = await api.configureApiCore({ enabled: true, port });
  assert.equal(result.ok, false);
  assert.equal(result.running, false);
  assert.equal(result.error, 'simulated startup failure');
});

test('configuration write errors return a failure without starting a server', async t => {
  const { port } = await setup(t);
  t.mock.method(fs, 'renameSync', () => { throw new Error('simulated write failure'); });
  const result = await api.configureApiCore({ enabled: true, port });
  assert.equal(result.ok, false);
  assert.equal(result.running, false);
  assert.equal(result.error, 'simulated write failure');
});

test('unavailable OS storage cannot replace a saved password or API token', async t => {
  const { dir } = await setup(t);
  const data = path.join(dir, 'data');
  await api.configureApiCore({ enabled: false });
  api.saveProxies([{ id: 'sample', password: 'test-only' }]);
  const files = ['proxies.json', 'api-config.json'].map(name => path.join(data, name));
  const originals = files.map(file => fs.readFileSync(file, 'utf8'));
  for (const raw of originals) assert.match(raw, /enc:v1:/);
  const unavailable = t.mock.method(safeStorage, 'isEncryptionAvailable', () => false);
  assert.throws(() => api.saveProxies([{ id: 'sample', password: 'changed' }]), /SECURE_STORAGE_UNAVAILABLE/);
  assert.throws(() => api.rotateApiTokenCore(), /SECURE_STORAGE_UNAVAILABLE/);
  assert.throws(() => api.loadProxies(), /SECURE_STORAGE_UNAVAILABLE/);
  unavailable.mock.restore();
  assert.deepEqual(files.map(file => fs.readFileSync(file, 'utf8')), originals);
  assert.equal(api.loadProxies()[0].password, 'test-only');
});

test('legacy plaintext proxy migration also protects the newly created backup', async t => {
  const { dir } = await setup(t);
  const file = path.join(dir, 'data', 'proxies.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify([{ id: 'example', password: 'fixture-only' }]));
  assert.equal(api.loadProxies()[0].password, 'fixture-only');
  for (const target of [file, file + '.bak']) {
    const raw = fs.readFileSync(target, 'utf8');
    assert.match(raw, /enc:v1:/);
    assert.doesNotMatch(raw, /fixture-only/);
  }
});

test('legacy API credentials migrate without rotation and unreadable data stays intact', async t => {
  const { dir } = await setup(t);
  const file = path.join(dir, 'data', 'api-config.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const token = require('node:crypto').randomBytes(32).toString('hex');
  fs.writeFileSync(file, JSON.stringify({ enabled: false, port: 39145, token }));
  assert.ok(api.getApiStatusCore().token === token);
  const stored = fs.readFileSync(file, 'utf8');
  assert.ok(stored.includes('enc:v1:') && !stored.includes(token));
  t.mock.method(safeStorage, 'decryptString', () => { throw new Error('unavailable'); });
  assert.throws(() => api.rotateApiTokenCore(), /SECURE_STORAGE_UNAVAILABLE/);
  assert.equal(fs.readFileSync(file, 'utf8'), stored);
});

test('oversized bodies never trigger a profile action, including chunked uploads', async t => {
  const { port } = await setup(t);
  const { ok, token } = await api.configureApiCore({ enabled: true, port });
  assert.equal(ok, true);
  const limit = Buffer.alloc(65536);
  const stops = () => api.listAuditLogsCore({ action: 'api.profile_stop' }).length;
  assert.equal(await request(port, token, [limit, 'x'], { 'Content-Length': 65537 }), 413);
  assert.equal(await request(port, token, [limit, 'x']), 413);
  assert.equal(stops(), 0);
  assert.equal(await request(port, token, [limit]), 200);
  assert.equal(stops(), 1);
});

test('an interrupted upload cannot trigger a profile action', { timeout: 5000 }, async t => {
  const { port } = await setup(t);
  const { ok, token } = await api.configureApiCore({ enabled: true, port });
  assert.equal(ok, true);
  await new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port, agent: false, method: 'POST', path: '/api/v1/profiles/test/stop',
      headers: { authorization: 'Bearer ' + token, Expect: '100-continue', 'Content-Length': 10 }
    });
    req.once('continue', () => {
      req.write('partial');
      req.destroy();
      resolve();
    });
    req.on('error', reject);
    req.flushHeaders();
  });
  await api.stopAutomationApiServer();
  assert.equal(api.listAuditLogsCore({ action: 'api.profile_stop' }).length, 0);
});

test('a failed rotation preserves the working token across restart', async t => {
  const { port } = await setup(t);
  const { ok, token } = await api.configureApiCore({ enabled: true, port });
  assert.equal(ok, true);
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('rotation write failed'); });
  assert.throws(() => api.rotateApiTokenCore(), /rotation write failed/);
  rename.mock.restore();
  assert.equal(await request(port, token), 200);
  const disabled = await api.configureApiCore({ enabled: false });
  assert.equal(disabled.running, false);
  const restarted = await api.configureApiCore({ enabled: true });
  assert.equal(restarted.running, true);
  assert.equal(await request(port, token), 200);
});

test('requests avoid config reads and immediately respect rotation and vault lock', async t => {
  const { port, dir } = await setup(t);
  assert.equal(api.getApiStatusCore().enabled, false);
  const { ok, token } = await api.configureApiCore({ enabled: true, port });
  assert.equal(ok, true);
  let reads = 0;
  const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) => {
    if (file === path.join(dir, 'data', 'api-config.json')) reads++;
    return read(file, ...args);
  });
  assert.equal(await request(port, 'wrong'), 401);
  assert.equal(await request(port, token), 200);
  assert.equal(reads, 0);
  const rotated = api.rotateApiTokenCore();
  reads = 0;
  assert.equal(await request(port, token), 401);
  assert.equal(await request(port, rotated.token), 200);
  assert.equal(await request(port, rotated.token, [], { origin: 'https://example.invalid' }), 403);
  assert.equal(api.setVaultPasswordCore('test-password').ok, true);
  api.lockVaultCore();
  assert.equal(await request(port, rotated.token), 423);
  assert.equal(api.unlockVaultCore('test-password').ok, true);
  assert.equal(await request(port, rotated.token), 200);
  fs.writeFileSync(path.join(dir, 'data', 'vault.json'), '{');
  assert.equal(await request(port, rotated.token), 423);
  assert.equal(reads, 0);
});
