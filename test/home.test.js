import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route, dailyHint, freeHint } from '../src/home.js';
import { encodeChallenge, runUrl } from '../src/challenge.js';

const hash = '#' + encodeChallenge({ word: 'janela', name: 'Ana' });

test('the plain address opens the home page', () => {
  assert.deepEqual(route('', null), { view: 'home' });
  assert.deepEqual(route('#', undefined), { view: 'home' });
});

test('a chosen mode is remembered by the history entry, so reload and back keep it', () => {
  assert.deepEqual(route('', { mode: 'daily' }), { view: 'daily' });
  assert.deepEqual(route('', { mode: 'free' }), { view: 'free' });
  assert.deepEqual(route('', { mode: 'other' }), { view: 'home' });
});

test('a challenge link skips the home page, whatever the history says', () => {
  const expected = { view: 'challenge', challenge: { word: 'janela', name: 'Ana' } };
  assert.deepEqual(route(hash, null), expected);
  assert.deepEqual(route(hash, { mode: 'free' }), expected);
});

test('a broken link falls back to the home page', () => {
  assert.deepEqual(route('#lixo!!', null), { view: 'home' });
});

test('word of the day hint: new, under way, done', () => {
  assert.equal(dailyHint({ outcome: null, started: false }), 'A mesma para todo mundo. Uma tentativa por dia.');
  assert.equal(dailyHint({ outcome: null, started: true }), 'Você já começou. Continue de onde parou.');
  assert.equal(dailyHint({ outcome: 1, started: true }), 'Feita: acertei com 1 erro 🟥⬜⬜⬜⬜⬜');
  assert.equal(dailyHint({ outcome: 'x', started: true }), 'Feita: não consegui 😵');
});

test('free words hint: new or under way', () => {
  assert.equal(freeHint(false), 'Jogue quantas quiser. As que você acertou não voltam.');
  assert.equal(freeHint(true), 'Você tem uma palavra em andamento.');
});

test('the challenge run is a mode the history entry can hold', () => {
  assert.deepEqual(route('', { mode: 'run' }), { view: 'run' });
});

test('a run link opens its run, whatever the history says', () => {
  const link = { words: ['janela', 'quinze'], name: 'Ana', score: 1 };
  assert.deepEqual(route(new URL(runUrl('https://x.dev', link)).hash, { mode: 'free' }), { view: 'run', runLink: link });
});
