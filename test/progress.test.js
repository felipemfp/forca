import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWon, mergeWon, pickWord, scoreLine } from '../src/progress.js';
import { WORDS } from '../src/words.js';

const LIST = ['abacate', 'janela', 'maçãs', 'tomate'];

test('a word already won is never drawn while others remain', () => {
  // Every possible random value, not a sample: only the missing word may come out.
  for (let n = 0; n < 50; n++) assert.equal(pickWord(LIST, ['abacate', 'janela', 'tomate'], n), 'maçãs');
});

test('winning every draw goes through the whole real list without a repeat', () => {
  let won = [];
  for (let i = 0; i < WORDS.length; i++) {
    const word = pickWord(WORDS, won, i * 7919);
    assert.ok(!won.includes(word), `repeated ${word} after ${i} wins`);
    won = mergeWon(won, [word]);
  }
  assert.equal(won.length, WORDS.length);
});

test('once everything is won the game still has a word to play', () => {
  assert.ok(LIST.includes(pickWord(LIST, LIST, 12345)));
});

test('every remaining word can be drawn', () => {
  const drawn = new Set([0, 1, 2].map((n) => pickWord(LIST, ['janela'], n)));
  assert.deepEqual([...drawn].sort(), ['abacate', 'maçãs', 'tomate']);
});

test('won words that are not in the list (from a challenge) do not affect the draw', () => {
  assert.equal(pickWord(['janela'], ['palavra'], 3), 'janela');
});

test('mergeWon counts a word once, and keeps words won in another tab', () => {
  assert.deepEqual(mergeWon(['janela'], ['janela']), ['janela']);
  assert.deepEqual(mergeWon(['janela', 'tomate'], ['abacate', 'janela']), ['janela', 'tomate', 'abacate']);
});

test('parseWon reads what was saved and survives missing or corrupted data', () => {
  assert.deepEqual(parseWon(JSON.stringify(['maçãs', 'janela'])), ['maçãs', 'janela']);
  for (const bad of ['', undefined, null, '{', 'null', '{"a":1}', '"janela"', '7']) assert.deepEqual(parseWon(bad), [], String(bad));
  assert.deepEqual(parseWon('["janela", 3, null, "janela"]'), ['janela']);
});

test('score line: nothing at zero, then singular and plural', () => {
  assert.equal(scoreLine(0), '');
  assert.equal(scoreLine(1), '1 palavra acertada');
  assert.equal(scoreLine(12), '12 palavras acertadas');
});
