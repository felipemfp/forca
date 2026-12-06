import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeChallenge, decodeChallenge, challengePath, challengeUrl, parseHash, cleanName } from '../src/challenge.js';

test('round trip keeps accents, cedilla and an emoji name', () => {
  const c = { word: 'coração', name: 'Zé 🦁' };
  assert.deepEqual(decodeChallenge(encodeChallenge(c)), c);
});

test('round trip without a name gives an empty name', () => {
  const p = encodeChallenge({ word: 'janela', name: '' });
  assert.ok(!p.includes('.'));
  assert.deepEqual(decodeChallenge(p), { word: 'janela', name: '' });
});

test('payload is URL-safe and does not show the word', () => {
  for (const word of ['janela', 'abacaxi', 'coração', 'aaaaaaaa']) {
    const p = encodeChallenge({ word, name: 'Ana' });
    assert.match(p, /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)?$/);
    assert.ok(!p.toLowerCase().includes(word.slice(0, 3)), `${p} leaks ${word}`);
  }
});

test('garbage, empty, truncated or wrong-shape payloads decode to null, never throw', () => {
  const good = encodeChallenge({ word: 'janela', name: 'Ana' });
  for (const bad of [undefined, null, '', '.', '!!!', '%%%', good.slice(0, 3), 'a.b.c', encodeChallenge({ word: 'abc', name: '' }), encodeChallenge({ word: 'abcdefghij', name: '' }), encodeChallenge({ word: 'jane1a', name: '' })]) {
    assert.equal(decodeChallenge(bad), null, `payload ${bad}`);
  }
});

test('name is cleaned: trimmed, control chars removed, capped at 20 characters', () => {
  assert.equal(cleanName('  Ana  '), 'Ana');
  assert.equal(cleanName('A\u0000n\na'), 'Ana');
  assert.equal(cleanName('x'.repeat(30)), 'x'.repeat(20));
  assert.equal(cleanName('🦁'.repeat(25)), '🦁'.repeat(20));
  assert.equal(cleanName(undefined), '');
});

test('name cannot carry a link: dots, slashes, colons and @ are dropped', () => {
  // WhatsApp previews the first link in a message; a reply quotes the challenger's name before our link.
  for (const evil of ['pix-gratis.com/x', 'https://evil.co', 'a@b.io', 'x.y']) {
    assert.doesNotMatch(cleanName(evil), /[.\/:@]/, evil);
  }
  assert.equal(cleanName('pix-gratis.com/x'), 'pix-gratiscomx');
  assert.equal(cleanName('Ana Lú'), 'Ana Lú');
});

test('every word in the list survives the challenge link', async () => {
  const { WORDS } = await import('../src/words.js');
  for (const word of WORDS) assert.deepEqual(decodeChallenge(encodeChallenge({ word, name: '' })), { word, name: '' }, word);
});

test('a decoded name is cleaned too', () => {
  const raw = encodeChallenge({ word: 'janela', name: 'y'.repeat(40) });
  assert.equal(decodeChallenge(raw).name, 'y'.repeat(20));
});

test('challengePath uses word length and outcome', () => {
  assert.equal(challengePath(7, 2), '/d/7-2/');
  assert.equal(challengePath(6, 0), '/d/6-0/');
  assert.equal(challengePath(8, 'x'), '/d/8-x/');
});

test('challengePath rejects impossible values', () => {
  for (const [len, out] of [[5, 0], [9, 0], [7, 6], [7, 7], [7, -1], [7, 'y'], [7, null]]) {
    assert.throws(() => challengePath(len, out), RangeError, `${len}-${out}`);
  }
});

test('challengeUrl counts letters, not UTF-16 units', () => {
  const url = challengeUrl('https://forca.felipemfp.dev', { word: 'coração', name: 'Ana', outcome: 3 });
  assert.match(url, /^https:\/\/forca\.felipemfp\.dev\/d\/7-3\/#[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(parseHash(new URL(url).hash), { word: 'coração', name: 'Ana' });
});

test('parseHash accepts with or without #, returns null for nothing', () => {
  const p = encodeChallenge({ word: 'janela', name: '' });
  assert.deepEqual(parseHash('#' + p), { word: 'janela', name: '' });
  assert.deepEqual(parseHash(p), { word: 'janela', name: '' });
  assert.equal(parseHash(''), null);
  assert.equal(parseHash('#'), null);
});
