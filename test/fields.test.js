const assert = require('node:assert/strict');
const { test } = require('node:test');
const { fields, hex } = require('../migration/fields');
test('profile IDs and UTF-16 field conversion stay compatible', () => {
  assert.deepEqual(fields(''), [false, 'Untitled Profile', '']);
  assert.deepEqual(fields('p_0-'), [true, 'p_0-', 'p_0-']);
  assert.deepEqual(fields(' \uFEFFنام\x00\x7f '), [false, 'نام', 'نام']);
  assert.equal(hex(fields('x'.repeat(39)+'😀')[2]).slice(-4), '3dd8');
  assert.equal(fields('a'.repeat(128))[0], true);
  assert.equal(fields('a'.repeat(129))[0], false);
});
