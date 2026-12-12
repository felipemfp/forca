import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runUrl, parseRunHash, RUN_PAGES, encodeChallenge, decodeChallenge, challengePath, challengeUrl, parseHash, cleanName } from '../src/challenge.js';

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

test('run link round trip: every word in order, name and score; the page is the score', () => {
  const run = { words: ['coração', 'janela', 'quinze'], name: 'Zé 🦁', score: 2 };
  const url = runUrl('https://x.dev', run);
  assert.match(url, /^https:\/\/x\.dev\/r\/2\/#2\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(parseRunHash(new URL(url).hash), run);
  const anonymous = { ...run, name: '' };
  const plain = runUrl('https://x.dev', anonymous);
  assert.match(plain, /#2\.[A-Za-z0-9_-]+$/, 'no empty part: a chat app could cut the link at two dots');
  assert.deepEqual(parseRunHash(new URL(plain).hash), anonymous);
});

test('a score past the last page uses the last page but keeps the real number', () => {
  const words = Array.from({ length: 60 }, (_, i) => 'abacax' + String.fromCharCode(97 + (i % 26)) + (i >= 26 ? String.fromCharCode(97 + Math.floor(i / 26)) : ''));
  const url = runUrl('https://x.dev', { words, name: '', score: 45 });
  assert.ok(url.startsWith(`https://x.dev/r/${RUN_PAGES}/#`), url);
  assert.equal(parseRunHash(new URL(url).hash).score, 45);
});

test('word links and run links are never taken for each other, and bad run links are null', () => {
  const good = new URL(runUrl('https://x.dev', { words: ['janela', 'quinze'], name: 'Ana', score: 1 })).hash;
  assert.equal(parseHash(good), null);
  assert.equal(parseRunHash('#' + encodeChallenge({ word: 'janela', name: 'Ana' })), null);
  const [, w, n] = good.slice(1).split('.');
  for (const bad of ['', '#', '..', '1', '1.', `0.${w}.${n}`, `2.${w}.${n}`, `-1.${w}.${n}`, `1x.${w}.${n}`, `${w}.${n}`, `1.${w}.!`, `1.!.${n}`, `1.${w.slice(0, 5)}.${n}`, `1.${w}.${n}.1`]) assert.equal(parseRunHash(bad), null, bad);
  const twice = new URL(runUrl('https://x.dev', { words: ['janela', 'janela'], name: '', score: 1 })).hash;
  assert.equal(parseRunHash(twice), null);
});

test('a run link longer than any real run is refused: every key press would have to read it again', () => {
  const letters = 'abcdefghij';
  const words = Array.from({ length: 1001 }, (_, i) => 'zz' + [...String(i).padStart(4, '0')].map((d) => letters[d]).join(''));
  const hash = (n) => new URL(runUrl('https://x.dev', { words: words.slice(0, n), name: '', score: 1 })).hash;
  assert.equal(parseRunHash(hash(1000)).words.length, 1000);
  assert.equal(parseRunHash(hash(1001)), null);
});
