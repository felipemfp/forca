// The word of the day: the same for everyone, picked by the date alone, so it needs no server.
import { DAILY_WORDS } from './daily-words.js';

/** The day of DAILY_WORDS[0]. Changing it shifts the whole schedule. */
export const DAILY_START = '2026-12-12';

const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / 86400000;

/** The calendar date in São Paulo as YYYY-MM-DD, whatever the device's time zone (same rule as futrivia). */
export function gameDate(now = new Date()) {
  const p = Object.fromEntries(parts.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export function dailyWord(day) {
  const n = DAILY_WORDS.length;
  const offset = dayNumber(day) - dayNumber(DAILY_START);
  return DAILY_WORDS[((offset % n) + n) % n];
}

export function dayLabel(day) {
  const [, month, date] = day.split('-');
  return `${date}/${month}`;
}

/** The letters already guessed in that day's word, from the saved text; none for another day or bad data. */
export function parseDaily(text, day) {
  try {
    const saved = JSON.parse(text);
    return saved?.day === day && Array.isArray(saved.guessed) ? saved.guessed : [];
  } catch {
    return [];
  }
}

/** The guesses to play on from: another tab may have played this day's word since this one was drawn. */
export function syncDaily(text, day, guessed) {
  const saved = parseDaily(text, day);
  return saved.length ? saved : guessed;
}

/** The text to save. Days only move forward: a tab still on yesterday's word must not erase today's result. */
export function saveDaily(text, day, guessed) {
  try {
    if (JSON.parse(text)?.day > day) return text;
  } catch { /* nothing readable saved */ }
  return JSON.stringify({ day, guessed });
}

/** The day a link's word counts for: the saved day if that was its word, so reopening it after midnight resumes that try. */
export function linkDay(text, word, today) {
  if (word === dailyWord(today)) return today;
  try {
    const { day } = JSON.parse(text);
    if (dailyWord(day) === word) return day;
  } catch { /* nothing readable saved */ }
  return today;
}
