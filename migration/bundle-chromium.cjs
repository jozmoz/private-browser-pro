'use strict';
// electron-builder afterPack hook. Only extract the pinned upstream archive,
// never browser installations, portable data or cached profile directories.
const fs = require('node:fs');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {pipeline} = require('node:stream/promises');

const release = '159.0.8154.58-1.1';
const name = 'ungoogled-chromium_' + release + '_windows_x64.zip';
const url = 'https://github.com/ungoogled-software/ungoogled-chromium-windows/releases/download/' + release + '/' + name;
const digest = '2d0d7967644adf1c96c668bb998fef14ff631c7cfc6ccd9af451a7dd49326d83';

module.exports = async function bundleChromium({appOutDir, electronPlatformName}) {
  if (electronPlatformName !== 'win32') return;
  const cache = path.join(__dirname, '..', 'target');
  fs.mkdirSync(cache, {recursive:true});
  const archive = path.join(cache, name);
  const input = fs.existsSync(archive) ? archive : archive + '.' + randomUUID() + '.part';
  const run = (command, args) => execFileSync(command, args, {windowsHide:true, stdio:'inherit'});
  try {
    if (input !== archive) {
      run('curl.exe',['--proto','=https','-fLsS','--retry','2','-o',input,url]);
    }
    const hash = createHash('sha256');
    await pipeline(fs.createReadStream(input), hash);
    if (hash.digest('hex') !== digest) throw Error('Chromium SHA-256 mismatch: ' + name);
    if (input !== archive) fs.renameSync(input, archive);
  } finally {
    if (input !== archive) fs.rmSync(input, {force:true});
  }

  const out = path.join(appOutDir, 'resources', 'chromium');
  fs.mkdirSync(out);
  run('tar.exe', ['-xf',archive,'--strip-components','1','-C',out]);
  const version = release.split('-')[0];
  for (const file of ['chrome.exe','chrome.dll','resources.pak','locales/en-US.pak',version+'.manifest']) {
    if (!fs.statSync(path.join(out,file)).size) throw Error('Missing Chromium file: ' + file);
  }
  for (const project of ['chromium','ungoogled-chromium','ungoogled-chromium-windows']) {
    const file = 'LICENSE.' + project + '.txt';
    fs.copyFileSync(path.join(__dirname, 'engine-notices', file), path.join(out, file));
  }
  fs.writeFileSync(path.join(out,'version.txt'), version);
  console.log('Bundled Chromium ' + version + ' for Windows x64 (SHA-256 verified)');
};
