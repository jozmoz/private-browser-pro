const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const api = require('../main');
const fixture = require('../migration/fixture');

test('last good array survives corrupt primary and invalid newest backups',t=>{
  const f = fixture();
  t.after(f.close);
  api.getProfileStorageInfoCore('p');
  const file = path.join(f.dir,'data','profiles.json');
  api.writeJsonAtomic(file,[{id:'a'}]);
  api.writeJsonAtomic(file,[{id:'b'}]);
  assert.deepEqual(JSON.parse(fs.readFileSync(file+'.bak')), [{id:'a'}]);
  fs.writeFileSync(file,'{');
  assert.equal(api.restoreLatestBackup('profiles.corrupt-',file),true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),[{id:'a'}]);
  fs.writeFileSync(file+'.bak','bad');
  fs.writeFileSync(path.join(f.dir,'data','profiles.corrupt-2.json'),'{}');
  fs.writeFileSync(path.join(f.dir,'data','profiles.corrupt-1.json'),'[{"id":"old"}]');
  assert.equal(api.restoreLatestBackup('profiles.corrupt-',file),true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),[{id:'old'}]);
  assert.equal(fs.readdirSync(path.dirname(file)).some(n=>n.endsWith('.tmp')),false);
});
