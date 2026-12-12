import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameDate, dailyWord, dayLabel, parseDaily, DAILY_START } from '../src/daily.js';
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

test('the published schedule is frozen: the first days keep their words', () => {
  // If this fails, the list was reordered and people on an old tab play a different word. Append instead.
  assert.deepEqual([0, 1, 2, 3].map((n) => dailyWord(addDays('2026-12-12', n))), ['rapadura', 'tanque', 'coelho', 'bermuda']);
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
