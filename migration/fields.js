const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { spawnSync } = require('node:child_process');
const { isValidProfileId, cleanGroup, cleanName } = require('../main');
const values = ['', 'a_1-', 'a'.repeat(128), 'b'.repeat(129), 'name.with.dots',
  '  فارسی  ', 'x\x00z', ' \uFEFFx\x7f ', '😀'.repeat(33), 'x'.repeat(39)+'😀', 'x'.repeat(59)+'😀',
  ...Array.from({length: 128}, (_,i) => String.fromCharCode(i))];
function fields(v) {
  return [isValidProfileId(v), cleanName(v), cleanGroup(v)];
}
function hex(s) { return Buffer.from(s, 'utf16le').toString('hex'); }
function benchmark(exe) {
  let sum = 0;
  const start = performance.now();
  for (let i = 0; i < 1000; i++) {
    for (const v of values) {
      const [valid,name,group] = fields(v);
      sum += Number(valid) + name.length + group.length;
    }
  }
  const jsMs = performance.now() - start;
  const file = path.resolve(__dirname, '..', 'target', 'release', exe + '.exe');
  const input = values.map(v => Buffer.from(v).toString('hex')).join('\n')+'\n';
  const result = spawnSync(file, [], { input, encoding: 'utf8' });
  assert.equal(result.status, 0, result.error || result.stderr);
  const rows = result.stdout.trimEnd().split(/\r?\n/);
  const stats = JSON.parse(rows.pop());
  assert.equal(stats.sum, sum);
  assert.deepEqual(rows, values.map(v => {
    const [valid,name,group] = fields(v);
    return [Number(valid),hex(name),hex(group)].join(':');
  }));
  console.log({ values: values.length, iterations: 1000, jsMs, rustMs: stats.ms });
}
module.exports = { values, fields, hex };
if (require.main === module) benchmark('field-check');
