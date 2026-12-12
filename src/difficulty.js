// How hard a word is, and which word comes next in a challenge run: easy ones first, then harder and harder.
// Every word in the list is an everyday one, so what makes it hard is its letters.
import { baseLetter } from './game.js';

/** Letters by how many of the game's words have them, most common first. */
const COMMON_FIRST = 'aoeirctnlsdmupgvhbfjqxzkwy';
/** The run reaches its hardest words at this one. */
export const RAMP = 12;
/** Share of the remaining words each step draws from. */
const WINDOW = 1 / 8;

const lettersOf = (word) => new Set([...word].map(baseLetter));

/** Wrong guesses made by someone who tries the most common letters first until the word is complete. */
export function missesBeforeSolved(word) {
  const letters = lettersOf(word);
  return Math.max(...[...letters].map((l) => COMMON_FIRST.indexOf(l))) + 1 - letters.size;
}

const rarity = (word) => [...lettersOf(word)].reduce((sum, l) => sum + COMMON_FIRST.indexOf(l), 0);

/** Easiest first. Ties end on the word itself, so every device gets the same order. */
export function byDifficulty(words) {
  return words
    .map((word) => ({ word, misses: missesBeforeSolved(word), rarity: rarity(word) }))
    .sort((a, b) => a.misses - b.misses || a.rarity - b.rarity || (a.word < b.word ? -1 : 1))
    .map(({ word }) => word);
}

/**
 * The word for a position (0 is the first) of a run, picked by the non-negative integer n. It skips won words and
 * those in use; when nothing else is left, won ones come back.
 */
export function rampWord(ordered, { position, won = [], inUse = [], n }) {
  const used = new Set(inUse);
  const seen = new Set([...won, ...inUse]);
  const unused = ordered.filter((w) => !used.has(w));
  const fresh = unused.filter((w) => !seen.has(w));
  const pool = fresh.length ? fresh : unused.length ? unused : ordered;
  const size = Math.ceil(pool.length * WINDOW);
  const start = Math.round(Math.min(position / (RAMP - 1), 1) * (pool.length - size));
  return pool[start + (n % size)];
}

/** FNV-1a, 32 bits: the same text gives the same number on every device. */
function hash(text) {
  let h = 0x811c9dc5;
  for (const unit of new TextEncoder().encode(text)) h = Math.imul(h ^ unit, 0x01000193) >>> 0;
  return h;
}

/** The word after the last one a link carries. It depends only on the words so far, so all who get there play the same. */
export function chainWord(ordered, played) {
  return rampWord(ordered, { position: played.length, inUse: played, n: hash(played.join(' ')) });
}
