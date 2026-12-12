import { test } from 'node:test';
import assert from 'node:assert/strict';
import { missesBeforeSolved, byDifficulty, rampWord, chainWord, RAMP } from '../src/difficulty.js';
import { WORDS } from '../src/words.js';

const ordered = byDifficulty(WORDS);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

test('misses count the common letters tried in vain before the word is complete', () => {
  assert.equal(missesBeforeSolved('aeiou'), 8); // r c t n l s d m come before u
  assert.equal(missesBeforeSolved('teoria'), 1); // a o e i r (c) t
  assert.ok(missesBeforeSolved('quinze') > missesBeforeSolved('notícia'));
  assert.equal(missesBeforeSolved('ação'), missesBeforeSolved('acao'));
});

test('ordering keeps every word once and does not depend on the input order', () => {
  assert.deepEqual([...ordered].sort(), [...WORDS].sort());
  assert.deepEqual(byDifficulty([...WORDS].reverse()), ordered);
});

test('words get harder along the run, then stay hard', () => {
  const at = (position) => mean(Array.from({ length: 400 }, (_, i) => missesBeforeSolved(rampWord(ordered, { position, n: i * 7919 }))));
  const curve = Array.from({ length: RAMP }, (_, i) => at(i));
  for (let i = 1; i < curve.length; i++) assert.ok(curve[i] >= curve[i - 1], `word ${i + 1} easier than word ${i}: ${curve}`);
  assert.ok(curve.at(-1) - curve[0] > 8, String(curve));
  assert.equal(at(RAMP + 50), at(RAMP - 1));
});

test('a ramp word is never won or in use while others remain, and there is always one', () => {
  const list = byDifficulty(['teoria', 'janela', 'quinze', 'notícia']);
  for (let position = 0; position < 15; position++) {
    for (let n = 0; n < 5; n++) {
      assert.equal(rampWord(list, { position, won: ['teoria', 'quinze'], inUse: ['janela'], n }), 'notícia');
      assert.notEqual(rampWord(list, { position, won: list, inUse: ['janela'], n }), 'janela');
      assert.ok(list.includes(rampWord(list, { position, won: list, inUse: list, n })));
    }
  }
});

test('past the end of a link everyone gets the same words: they come from the words so far', () => {
  let played = ['teoria', 'janela'];
  const again = [...played];
  for (let i = 0; i < 40; i++) {
    const word = chainWord(ordered, played);
    assert.ok(!played.includes(word));
    assert.equal(chainWord(ordered, again), word);
    played = [...played, word];
    again.push(word);
  }
  assert.notEqual(chainWord(ordered, ['teoria', 'janela']), chainWord(ordered, ['teoria', 'quinze']));
});
