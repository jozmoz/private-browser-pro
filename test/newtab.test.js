const assert = require('node:assert/strict');
const { test } = require('node:test');
const { destination } = require('../assets/newtab');

test('new tab accepts HTTP(S), nested domains, ports and pasted URLs', () => {
  assert.equal(destination('   '), '');
  assert.equal(destination(' http://localhost:4000/home '), 'http://localhost:4000/home');
  assert.equal(destination('https://example.org/a b'), 'https://example.org/a%20b');
  assert.equal(destination('docs.example.org:8888?q=1#page'), 'https://docs.example.org:8888/?q=1#page');
  assert.equal(destination('127.0.0.1:4443'), 'https://127.0.0.1:4443/');
});

test('queries and non-web schemes cannot navigate outside HTTP(S)', () => {
  for (const q of ['یک پرسش', 'cats & dogs', 'javascript:alert(1)', 'file:///tmp',
    'data:text/html,hello', 'chrome://settings', 'https://', 'example.org not a URL']) {
    const url = new URL(destination(q));
    assert.equal(url.origin, 'https://www.google.com');
    assert.equal(url.pathname, '/search');
    assert.equal(url.searchParams.get('q'), q);
  }
});
