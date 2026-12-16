// Verify outputs without executing either installer or touching installed data.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const asar = require('@electron/asar');
const {createWorker} = require('../storage-worker');
const fixture = require('./fixture');

async function check() {
  const dir = path.resolve(__dirname,process.env.JOZMOZ_BANDWIDTH_BUILD==='network-fix'?'../dist/network-fix':process.env.JOZMOZ_BANDWIDTH_BUILD?'../dist/bandwidth':'../dist/'+require('../package.json').version);
  const resources = path.join(dir,'win-unpacked','resources');
  const archive = path.join(resources,'app.asar');
  const files = asar.listPackage(archive).map(f=>f.replaceAll('\\','/').replace(/^\//,''));
  for (const name of ['main.js','bandwidth.js','rust-core.js','storage-worker.js','preload.js','renderer.js','styles.css','index.html',
    'assets/newtab.js','assets/newtab.css','assets/newtab.html','assets/theme.css']) {
    assert.ok(files.includes(name),name);
    assert.ok(asar.extractFile(archive,name).equals(fs.readFileSync(path.join(__dirname,'..',name))),name);
  }
  assert.equal(JSON.parse(asar.extractFile(archive,'package.json')).version,require('../package.json').version);
  assert.deepEqual(files.filter(f=>/^data\//.test(f) && f!=='data/profiles.seed.json'),[]);
  assert.deepEqual(files.filter(f=>/^(native|target|test|migration)\//.test(f)),[]);
  for(const item of ['jozmoz.js','jozmoz_bg.wasm']) {
    assert.ok(fs.readFileSync(path.join(resources,'core',item)).equals(fs.readFileSync(path.join(__dirname,'../target/core',item))));
  }
  assert.equal(require(path.join(resources,'core','jozmoz.js')).rate(512),512);
  const workerPath = path.join(resources,'jozmoz-worker.exe');
  assert.ok(fs.readFileSync(workerPath).equals(fs.readFileSync(path.join(__dirname,'../target/release/jozmoz-worker.exe'))));
  const f=fixture();
  try {
    f.put('demo/Default/Cache/a',42);
    const worker=createWorker(f.root,workerPath);
    try { assert.equal((await worker.info('demo')).cacheBytes,42); }
    finally {worker.close();}
  } finally {f.close();}
  const outputs=fs.readdirSync(dir).filter(f=>f.endsWith('.exe'));
  assert.equal(outputs.length,process.env.JOZMOZ_BANDWIDTH_BUILD ? 1 : 2);
  for (const name of outputs) {
    const file=path.join(dir,name);
    const header=Buffer.alloc(2);
    const fd=fs.openSync(file,'r');
    try {fs.readSync(fd,header);} finally {fs.closeSync(fd);}
    assert.equal(header.toString(),'MZ');
    console.log(name,fs.statSync(file).size);
  }
  // Compare actual installer payload bytes when the builder's 7za binary is available.
  if (process.env.JOZMOZ_7ZA) {
    const {spawnSync} = require('node:child_process');
    for (const name of outputs) {
      for (const asset of ['app.asar','jozmoz-worker.exe','core\\jozmoz.js','core\\jozmoz_bg.wasm']) {
        const result = spawnSync(process.env.JOZMOZ_7ZA,
          ['x','-so','-bsp0',path.join(dir,name),'resources\\'+asset],
          {windowsHide:true,maxBuffer:4*1024*1024});
        assert.ok(result.status === 0 || (result.status === 1 &&
          result.stderr.toString().includes('data after the end of archive')), result.stderr.toString());
        assert.ok(result.stdout.equals(fs.readFileSync(path.join(resources,asset))),name+' '+asset);
        console.log('Embedded bytes match',name,asset);
      }
    }
  }
  console.log('Packaged UI, main, helper, data exclusions, version and storage IPC passed.');
}
check().catch(err => {console.error(err); process.exitCode=1;});
