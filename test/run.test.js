import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRun, runGame, playRun, nextRunWord, runScore, parseRun, parseBest, freshWord, runHint, runEnd } from '../src/run.js';
import { status, MAX_ERRORS } from '../src/game.js';

const type = (run, letters) => [...letters].reduce(playRun, run);
const errors = (run) => runGame(run).errors;

test('errors carry over to the next word: one doll for the whole run', () => {
  let run = type(newRun('janela'), 'xzjanel');
  assert.equal(status(runGame(run)), 'won');
  run = nextRunWord(run, 'tomate');
  assert.equal(errors(run), 2);
  assert.deepEqual(runGame(run).guessed, []);
  run = type(run, 'xzqw');
  assert.equal(errors(run), MAX_ERRORS);
  assert.equal(status(runGame(run)), 'lost');
  assert.equal(runScore(run), 1);
});

test('the score counts the current word only once it is won', () => {
  let run = type(newRun('janela'), 'jane');
  assert.equal(runScore(run), 0);
  run = playRun(run, 'l');
  assert.equal(runScore(run), 1);
  run = nextRunWord(run, 'tomate');
  assert.equal(runScore(run), 1);
});

test('the run only moves on after a win: no skipping a hard word, no going on after the doll dies', () => {
  const playing = type(newRun('janela'), 'ja');
  assert.equal(nextRunWord(playing, 'tomate'), playing);
  const dead = type(newRun('janela'), 'qwrtyu');
  assert.equal(nextRunWord(dead, 'tomate'), dead);
  assert.equal(playRun(dead, 'a'), dead);
});

test('a saved run resumes with the same word, letters, errors and score', () => {
  const run = type(nextRunWord(type(newRun('janela'), 'xjanel'), 'maçãs'), 'zm');
  const back = parseRun(JSON.stringify(run));
  assert.deepEqual(back, run);
  assert.equal(errors(back), 2);
});

test('unreadable or impossible saved runs are dropped, and bad letters inside a good one are ignored', () => {
  const good = { done: [], start: 0, word: 'janela', guessed: [] };
  for (const bad of ['', '{', 'null', '[]', '7']) assert.equal(parseRun(bad), null, bad);
  for (const patch of [{ word: '' }, { word: 5 }, { word: '123456' }, { done: 'a' }, { done: [1] }, { start: -1 }, { start: 6 }, { start: 1.5 }, { guessed: 'ab' }]) {
    assert.equal(parseRun(JSON.stringify({ ...good, ...patch })), null, JSON.stringify(patch));
  }
  assert.deepEqual(parseRun(JSON.stringify({ ...good, guessed: ['j', '1', null, 'j', 'x'] })).guessed, ['j', 'x']);
});

test('best score reads what was saved and treats bad data as none', () => {
  assert.equal(parseBest('7'), 7);
  for (const bad of ['', 'x', '-3', '2.5', 'NaN', 'null']) assert.equal(parseBest(bad), 0, bad);
});

test('a drawn word is never one in use, even after every word has been won', () => {
  const list = ['janela', 'tomate', 'abacate'];
  for (let n = 0; n < 12; n++) {
    assert.equal(freshWord(list, ['janela'], ['tomate'], n), 'abacate');
    assert.notEqual(freshWord(list, list, ['tomate'], n), 'tomate');
  }
  assert.ok(list.includes(freshWord(list, list, list, 5)));
});

test('home hint: first time, with a best score, and under way', () => {
  assert.equal(runHint(null, 0), 'Acerte o máximo de palavras com um boneco só.');
  assert.equal(runHint(newRun('janela'), 0), 'Acerte o máximo de palavras com um boneco só.');
  assert.equal(runHint(null, 1), 'Um boneco só para todas. Recorde: 1 palavra.');
  assert.equal(runHint(type(newRun('janela'), 'qwrtyu'), 4), 'Um boneco só para todas. Recorde: 4 palavras.');
  assert.equal(runHint(type(newRun('janela'), 'q'), 4), 'Em andamento: 0 palavras, 5 chances.');
  assert.equal(runHint(nextRunWord(type(newRun('janela'), 'qwrtyjanel'), 'tomate'), 1), 'Em andamento: 1 palavra, 1 chance.');
});

test('end panel: between words and when the doll dies', () => {
  const won = type(newRun('janela'), 'qjanel');
  assert.deepEqual(runEnd(won, 1), { title: 'Acertou! 1 palavra até agora.', note: 'Restam 5 chances.' });
  const second = type(nextRunWord(won, 'tomate'), 'qwrztomae');
  assert.deepEqual(runEnd(second, 2), { title: 'Acertou! 2 palavras até agora.', note: 'Resta 1 chance.' });
  const dead = type(nextRunWord(won, 'tomate'), 'qwrzx');
  assert.deepEqual(runEnd(dead, 1), { title: 'Fim do desafio: 1 palavra.', note: 'É o seu recorde!' });
  assert.deepEqual(runEnd(dead, 8), { title: 'Fim do desafio: 1 palavra.', note: 'Seu recorde: 8 palavras.' });
  assert.deepEqual(runEnd(type(newRun('janela'), 'qwrtyu'), 0), { title: 'Fim do desafio: 0 palavras.', note: '' });
});
