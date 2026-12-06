import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../src/words.js';

const LETTERS = /^[a-záàâãéêíóôõúç]+$/;
const len = (w) => [...w.normalize('NFC')].length;

test('WORDS is an array of a playable size', () => {
  assert.ok(Array.isArray(WORDS));
  assert.ok(WORDS.length >= 500, `only ${WORDS.length} words`);
  assert.ok(WORDS.length <= 1200, `${WORDS.length} words`);
});

test('every word is lowercase PT-BR letters only, 6 to 8 letters', () => {
  for (const w of WORDS) {
    assert.equal(typeof w, 'string');
    assert.match(w, LETTERS, `bad charset: ${w}`);
    const n = len(w);
    assert.ok(n >= 6 && n <= 8, `bad length ${n}: ${w}`);
  }
});

test('every word is NFC', () => {
  for (const w of WORDS) assert.equal(w, w.normalize('NFC'), `not NFC: ${w}`);
});

test('no duplicates', () => {
  assert.equal(new Set(WORDS).size, WORDS.length);
});

test('sorted with pt-BR collation', () => {
  const sorted = [...WORDS].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  assert.deepEqual(WORDS, sorted);
});

test('each length 6, 7 and 8 has at least 100 words', () => {
  for (const n of [6, 7, 8]) {
    const count = WORDS.filter((w) => len(w) === n).length;
    assert.ok(count >= 100, `length ${n}: only ${count}`);
  }
});

test('denylisted words never appear', () => {
  const deny = [
    // conjugated verbs
    'falamos', 'comeram', 'fizeram', 'estavam', 'tínhamos',
    // infinitives
    'cantar', 'comprar', 'dormir', 'escrever',
    // proper names and places
    'brasil', 'maria', 'antônio', 'paraná', 'portugal',
    // grim
    'cadáver', 'assassino',
  ];
  const set = new Set(WORDS);
  for (const w of deny) assert.ok(!set.has(w), `denylisted word present: ${w}`);
});

test('at least 50 words carry an accent or cedilla', () => {
  const count = WORDS.filter((w) => /[^a-z]/.test(w)).length;
  assert.ok(count >= 50, `only ${count} non-ASCII words`);
});
