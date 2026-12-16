'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const fixture = require('../migration/fixture');

test('engine discovery works offline and keeps version files isolated', () => {
  const f = fixture();
  const oldResources = process.resourcesPath;
  const roots = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'];
  const env = roots.map(key => process.env[key]);
  try {
    for (const key of roots) process.env[key] = f.dir;
    process.resourcesPath = path.join(f.dir, 'resources');
    const {discoverBrowsers, findChromiumBinary} = require('../main');
    const bundle = path.join(process.resourcesPath, 'chromium');
    const download = path.join(f.dir, 'data', 'chromium');
    fs.mkdirSync(download);
    fs.writeFileSync(path.join(download, 'version.txt'), '140.1.0.1');
    assert.equal(findChromiumBinary(), null);
    fs.mkdirSync(bundle, {recursive:true});
    const exe = path.join(bundle, 'chrome.exe');
    fs.writeFileSync(exe, '');
    fs.writeFileSync(path.join(bundle, 'version.txt'), '159.0.8154.58');
    assert.equal(findChromiumBinary(), exe);
    assert.equal(discoverBrowsers()[0].fullVersion, '159.0.8154.58');
    fs.writeFileSync(path.join(download, 'chrome.exe'), '');
    assert.equal(findChromiumBinary(), exe);
    assert.equal(discoverBrowsers()[1].fullVersion, '140.1.0.1');
    // A newly launched manager should not downgrade a newer downloaded engine.
    fs.mkdirSync(path.join(download,'161.0.0.0'));
    delete require.cache[require.resolve('../main')];
    assert.equal(require('../main').findChromiumBinary(),path.join(download,'chrome.exe'));
    if (process.platform === 'win32') {
      const brave = path.join(f.dir, 'BraveSoftware', 'Brave-Browser', 'Application');
      fs.mkdirSync(path.join(brave, '159.0.0.0'), {recursive:true});
      fs.writeFileSync(path.join(brave, 'brave.exe'), '');
      assert.equal(findChromiumBinary(), path.join(brave, 'brave.exe'));
    }
  } finally {
    if (oldResources === undefined) delete process.resourcesPath;
    else process.resourcesPath = oldResources;
    roots.forEach((key,i) => {
      if (env[i] === undefined) delete process.env[key];
      else process.env[key] = env[i];
    });
    f.close();
  }
});
