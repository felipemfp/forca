import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ERRORS, baseLetter, newGame, guess, status, mask, wrongLetters, outcome } from '../src/game.js';

const play = (word, letters) => letters.split('').reduce(guess, newGame(word));
const shown = (state) => mask(state).map((c) => (c.revealed ? c.char : '_')).join('');

test('baseLetter strips accents and cedilla, keeps a-z', () => {
  assert.equal(baseLetter('Ã'), 'a');
  assert.equal(baseLetter('ç'), 'c');
  assert.equal(baseLetter('é'), 'e');
  assert.equal(baseLetter('z'), 'z');
  assert.equal(baseLetter('1'), null);
  assert.equal(baseLetter('ab'), null);
  assert.equal(baseLetter(''), null);
});

test('guessing A reveals every A-family letter, keeping the original spelling', () => {
  const s = play('maçãs', 'a');
  assert.equal(shown(s), '_a_ã_');
  assert.equal(s.errors, 0);
});

test('guessing C reveals Ç', () => {
  assert.equal(shown(play('maçãs', 'c')), '__ç__');
});

test('accented guess counts as its base letter', () => {
  assert.equal(shown(play('maçãs', 'ã')), '_a_ã_');
});

test('word is normalized to NFC lowercase so decomposed input still matches', () => {
  const s = play('MAÇÃS', 'c');
  assert.equal(s.word, 'maçãs');
  assert.equal(shown(s), '__ç__');
});

test('a miss adds one error', () => {
  const s = play('janela', 'z');
  assert.equal(s.errors, 1);
  assert.deepEqual(wrongLetters(s), ['z']);
});

test('repeated guess does not count again, hit or miss', () => {
  const s = play('janela', 'zzaa');
  assert.equal(s.errors, 1);
  assert.deepEqual(s.guessed, ['z', 'a']);
});

test('invalid input is ignored', () => {
  const s = play('janela', '1 -');
  assert.deepEqual(s, newGame('janela'));
});

test('guess returns a new state and leaves the old one untouched', () => {
  const s0 = newGame('janela');
  const s1 = guess(s0, 'j');
  assert.notEqual(s0, s1);
  assert.deepEqual(s0.guessed, []);
});

test(`${MAX_ERRORS} misses loses`, () => {
  assert.equal(MAX_ERRORS, 6);
  const s = play('janela', 'bcdfgh');
  assert.equal(s.errors, 6);
  assert.equal(status(s), 'lost');
  assert.equal(outcome(s), 'x');
});

test('five misses is still playing', () => {
  assert.equal(status(play('janela', 'bcdfg')), 'playing');
});

test('revealing every letter wins, and outcome is the error count', () => {
  const s = play('janela', 'zjanel');
  assert.equal(status(s), 'won');
  assert.equal(outcome(s), 1);
});

test('perfect game outcome is 0', () => {
  assert.equal(outcome(play('janela', 'janel')), 0);
});

test('outcome is null while playing', () => {
  assert.equal(outcome(play('janela', 'j')), null);
});

test('guess after the game ends does not change the state', () => {
  const won = play('janela', 'janel');
  assert.equal(guess(won, 'z'), won);
  const lost = play('janela', 'bcdfgh');
  assert.equal(guess(lost, 'a'), lost);
});

test('mask exposes every letter of a finished lost game only via the word, not as revealed', () => {
  const s = play('janela', 'bcdfgh');
  assert.ok(mask(s).every((c) => !c.revealed));
});
