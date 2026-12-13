const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

test('the initial Running count uses the current session snapshot on every profile load', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../renderer.js'), 'utf8');
  const counters = ['running', 'ready', 'review'].map(key => ({ getAttribute: () => key }));
  let running = ['work'];
  const api = {
    listProfiles: async () => [{ id: 'work', status: 'review' }, { id: 'personal' }],
    getRunning: async () => ({ running })
  };
  const load = vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, 'return loadProfiles; })();'), {
    document: {
      readyState: 'loading',
      addEventListener() {},
      getElementById: () => null,
      querySelectorAll: selector => selector === '[data-status-count]' ? counters : []
    },
    localStorage: { getItem: () => null },
    window: { api }
  });
  await load();
  assert.deepEqual(counters.map(node => node.textContent), ['1', '1', '0']);
  running = [];
  await load();
  assert.deepEqual(counters.map(node => node.textContent), ['0', '1', '1']);
});
