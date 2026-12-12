// The words this player has already won, and the draw that skips them. Pure: app.js does the saving.

/** Saved text -> list of unique words. Anything unreadable counts as no progress. */
export function parseWon(text) {
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) ? [...new Set(list.filter((w) => typeof w === 'string'))] : [];
  } catch {
    return [];
  }
}

export function mergeWon(won, more) {
  return [...new Set([...won, ...more])];
}

/** A word not won yet, picked by the non-negative integer n. Only when all are won do they come back. */
export function pickWord(words, won, n) {
  const done = new Set(won);
  const left = words.filter((w) => !done.has(w));
  const pool = left.length ? left : words;
  return pool[n % pool.length];
}

export function scoreLine(count) {
  if (!count) return '';
  return count === 1 ? '1 palavra acertada' : `${count} palavras acertadas`;
}
