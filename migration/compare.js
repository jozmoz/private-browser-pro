const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const path = require('node:path');
const api = require('../main');

function compare(name,n,run,args=[]) {
  const expected = run();
  let units = 0;
  const start = performance.now();
  for(let i=0;i<n;i++) units += run().length;
  const jsMs = performance.now() - start;
  assert.equal(units,n*expected.length);
  const result = spawnSync(path.join(__dirname,'../target/release/examples/compare.exe'),
    [name,String(n),...args],{ encoding:'utf8',maxBuffer: 4*1024*1024 });
  assert.equal(result.status,0,result.error || result.stderr);
  assert.equal(result.stdout,expected);
  console.log({name,n,jsMs:+jsMs.toFixed(3),rustMs:Number(result.stderr)});
}
const cookies = Array.from({length:1000},(_,i) => ({
  domain:i%2 ? '.example.test':'example.test',httpOnly:i%3===0,secure:i%5===0,
  path:i%2 ? '/demo':'',expirationDate:i%2 ? 1234:null,name:'نام',value:'a\tb'
}));
compare('cookies',100,()=>api.serializeCookiesOutput(cookies,'netscape'));
compare('tags',10000,()=>api.cleanTags('   a, ،مثال ,b,c,d,e,f,g,h,i,j,k').join('|'));
const f = require('./fixture')();
try {
  const fs = require('node:fs');
  const file = path.join(f.dir,'data','profiles.json');
  api.getProfileStorageInfoCore('p');
  const sample = [{id:'demo'}];
  api.writeJsonAtomic(file,sample);
  compare('recovery',30,()=>{
    api.writeJsonAtomic(file,sample);
    assert.equal(api.restoreLatestBackup('profiles.corrupt-',file),true);
    return fs.readFileSync(file,'utf8');
  });
} finally { f.close(); }
