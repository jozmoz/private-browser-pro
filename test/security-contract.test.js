const {test} = require('node:test');
const assert = require('node:assert/strict');
const api = require('../main');

test('local host validation accepts only the bound endpoint',()=>{
  assert.ok(api.isAllowedApiHostHeader(' LOCALHOST:39145 ',39145));
  assert.ok(api.isAllowedApiHostHeader('127.0.0.1:39145',39145));
  for (const host of ['localhost','localhost:39146','example.test:39145','[::1]:39145','localhost:039145']) {
    assert.equal(api.isAllowedApiHostHeader(host,39145),false);
  }
  for (const ip of ['::1','127.0.0.1','::ffff:127.0.0.1']) assert.ok(api.isLocalAddress(ip));
  assert.equal(api.isLocalAddress('127.0.0.2'),false);
});
test('v1 bundle headers enforce exact sizes and integral KDF limits',()=>{
  const header = { kdf:'pbkdf2-sha256',iterations:210000 };
  for (const n of [10000,210000,1000000]) assert.ok(api.validBundleParameters({...header,iterations:n},16,12,16));
  for (const n of [0,9999,1.5,1000001,'210000']) assert.equal(api.validBundleParameters({...header,iterations:n},16,12,16),false);
  for (const sizes of [[15,12,16],[16,13,16],[16,12,15]]) assert.equal(api.validBundleParameters(header,...sizes),false);
});
