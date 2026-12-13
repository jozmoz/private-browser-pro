const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fixture = require('../migration/fixture');
const api = require('../main');

test('engine versions sort numerically and skip incomplete names', t=>{
  const f=fixture();
  t.after(f.close);
  const bin=path.join(f.root,'engine','browser.exe');
  assert.equal(api.detectVersionFromDirectory(bin),null);
  for(const name of ['9.9.8.100','11.10.2.3','11.2.4.5','22.0','90.0.0.1x']) {
    f.put('engine/'+name+'/stub',1);
  }
  assert.equal(api.detectVersionFromDirectory(bin),'11.10.2.3');
});
test('session snapshot counts multiple launches and keeps profile ordering',()=>{
  const records=['p2','p1','p2','p3'].map(profileId=>({profileId}));
  assert.deepEqual(api.snapshotRecords(records),{running:['p2','p1','p3'],counts:{p2:2,p1:1,p3:1}});
  assert.deepEqual(api.snapshotRecords([]),{running:[],counts:{}});
});
