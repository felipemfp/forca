import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../src/storage.js';

function fakeLocalStorage() {
  const data = new Map();
  const ls = { full: false, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { if (ls.full) throw new Error('QuotaExceededError'); data.set(k, v); } };
  return ls;
}

test('reads back what it saved, and what another tab saved later', () => {
  const ls = fakeLocalStorage();
  const s = createStorage(() => ls);
  assert.equal(s.get('a'), '');
  s.set('a', '1');
  assert.equal(s.get('a'), '1');
  ls.setItem('a', 'other tab');
  assert.equal(s.get('a'), 'other tab');
});

test('when a write fails, the new value wins over the old saved one', () => {
  const ls = fakeLocalStorage();
  const s = createStorage(() => ls);
  s.set('a', 'old');
  ls.full = true;
  s.set('a', 'new');
  assert.equal(s.get('a'), 'new');
  ls.full = false;
  s.set('a', 'newest');
  ls.setItem('a', 'other tab');
  assert.equal(s.get('a'), 'other tab');
});

test('blocked localStorage (even reading it throws) keeps values in memory', () => {
  const s = createStorage(() => { throw new Error('SecurityError'); });
  assert.equal(s.get('a'), '');
  s.set('a', '1');
  assert.equal(s.get('a'), '1');
});
