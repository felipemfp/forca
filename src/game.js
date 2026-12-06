// Hangman rules as pure functions over a plain, immutable state. No DOM: runs in the browser and in node --test.
// Letters are compared without accents (guessing A reveals Á, Ã, Â, À; C reveals Ç); the word keeps its spelling.

export const MAX_ERRORS = 6;

/** The a-z letter a single character counts as, or null if it is not a letter. */
export function baseLetter(ch) {
  if (typeof ch !== 'string' || [...ch].length !== 1) return null;
  const base = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return /^[a-z]$/.test(base) ? base : null;
}

export function newGame(word) {
  return { word: word.normalize('NFC').toLowerCase(), guessed: [], errors: 0 };
}

function letters(state) {
  return new Set([...state.word].map(baseLetter));
}

export function status(state) {
  if (state.errors >= MAX_ERRORS) return 'lost';
  const guessed = new Set(state.guessed);
  return [...letters(state)].every((l) => guessed.has(l)) ? 'won' : 'playing';
}

/** Returns a new state; the same state object when the guess changes nothing (invalid, repeated, game over). */
export function guess(state, input) {
  const letter = baseLetter(input);
  if (!letter || state.guessed.includes(letter) || status(state) !== 'playing') return state;
  const miss = !letters(state).has(letter);
  return { ...state, guessed: [...state.guessed, letter], errors: state.errors + (miss ? 1 : 0) };
}

export function mask(state) {
  const guessed = new Set(state.guessed);
  return [...state.word].map((char) => ({ char, revealed: guessed.has(baseLetter(char)) }));
}

export function wrongLetters(state) {
  const inWord = letters(state);
  return state.guessed.filter((l) => !inWord.has(l));
}

/** The result used in the share link: the error count when won, 'x' when lost, null while playing. */
export function outcome(state) {
  const s = status(state);
  return s === 'won' ? state.errors : s === 'lost' ? 'x' : null;
}
