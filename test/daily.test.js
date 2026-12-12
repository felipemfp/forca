import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gameDate, dailyWord, dayLabel, parseDaily, syncDaily, saveDaily, linkDay, DAILY_START } from '../src/daily.js';
import { DAILY_WORDS } from '../src/daily-words.js';
import { WORDS } from '../src/words.js';
import { encodeChallenge, decodeChallenge } from '../src/challenge.js';

const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

test('the day turns at midnight in São Paulo, not in UTC', () => {
  assert.equal(gameDate(new Date('2026-12-13T02:59:59Z')), '2026-12-12');
  assert.equal(gameDate(new Date('2026-12-13T03:00:00Z')), '2026-12-13');
});

test('a whole year of days has no repeated word, then the schedule starts over', () => {
  const year = DAILY_WORDS.map((_, i) => dailyWord(addDays(DAILY_START, i)));
  assert.ok(year.length >= 365);
  assert.equal(new Set(year).size, year.length);
  assert.equal(dailyWord(addDays(DAILY_START, DAILY_WORDS.length)), year[0]);
});

test('a device clock set before the start still gets a word', () => {
  assert.equal(dailyWord(addDays(DAILY_START, -1)), DAILY_WORDS.at(-1));
});

test('the published schedule is frozen: start day and the first 366 words', () => {
  // If this fails, days already played changed their word. Append to the list instead of editing it.
  assert.equal(dailyWord('2026-12-12'), 'rapadura');
  const digest = createHash('sha256').update(DAILY_WORDS.slice(0, 366).join(',')).digest('hex');
  assert.equal(digest, '46568929a3df77cbe76427655f8d159c4929f69ce636f805b8034f9a913b05bf');
});

test('free games can never draw a word of the day', () => {
  const free = new Set(WORDS);
  assert.deepEqual(DAILY_WORDS.filter((w) => free.has(w)), []);
});

test('every word of the day is playable through a challenge link', () => {
  for (const word of DAILY_WORDS) assert.deepEqual(decodeChallenge(encodeChallenge({ word, name: '' })), { word, name: '' }, word);
});

test('day label is day/month', () => {
  assert.equal(dayLabel('2027-01-09'), '09/01');
});

test('saved guesses come back only for the same day, and never from corrupted data', () => {
  const saved = JSON.stringify({ day: '2026-12-12', guessed: ['a', 'r'] });
  assert.deepEqual(parseDaily(saved, '2026-12-12'), ['a', 'r']);
  assert.deepEqual(parseDaily(saved, '2026-12-13'), []);
  for (const bad of ['', undefined, '{', 'null', '[]', '{"day":"2026-12-12"}', '{"day":"2026-12-12","guessed":"ar"}']) {
    assert.deepEqual(parseDaily(bad, '2026-12-12'), [], String(bad));
  }
});

test('one try per day across tabs: what is saved for the day wins over a stale board', () => {
  const saved = JSON.stringify({ day: '2026-12-12', guessed: ['b', 'c', 'e', 'f', 'g', 'h'] });
  assert.deepEqual(syncDaily(saved, '2026-12-12', []), ['b', 'c', 'e', 'f', 'g', 'h']);
  // Nothing saved for this day (cleared, or already replaced by the next day): keep the game on screen.
  assert.deepEqual(syncDaily('', '2026-12-12', ['a']), ['a']);
  assert.deepEqual(syncDaily(saved, '2026-12-11', ['a']), ['a']);
});

test('a tab still on yesterday never overwrites the result of today', () => {
  const today = JSON.stringify({ day: '2026-12-13', guessed: ['t'] });
  assert.equal(saveDaily(today, '2026-12-12', ['r']), today);
  assert.deepEqual(parseDaily(saveDaily(today, '2026-12-13', ['t', 'a']), '2026-12-13'), ['t', 'a']);
  assert.deepEqual(parseDaily(saveDaily(today, '2026-12-14', ['c']), '2026-12-14'), ['c']);
  assert.deepEqual(parseDaily(saveDaily('{', '2026-12-12', ['r']), '2026-12-12'), ['r']);
});

test("a link to a past word of the day stays on the day it was played, so midnight gives no second try", () => {
  const played = JSON.stringify({ day: '2026-12-12', guessed: ['b', 'c'] });
  assert.equal(linkDay(played, dailyWord('2026-12-12'), '2026-12-13'), '2026-12-12');
  assert.equal(linkDay(played, dailyWord('2026-12-13'), '2026-12-13'), '2026-12-13');
  assert.equal(linkDay(played, 'janela', '2026-12-13'), '2026-12-13');
});

test('a link falls back to today when nothing readable is saved', () => {
  const word = dailyWord('2026-12-12');
  for (const text of ['', 'lixo', 'null', '{"day":5}', '{"day":"x","guessed":[]}']) assert.equal(linkDay(text, word, '2026-12-13'), '2026-12-13');
});
