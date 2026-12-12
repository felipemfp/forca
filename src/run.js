// The challenge run: as many words as possible with one doll, so errors carry over from word to word.
// A run is plain data, saved as JSON: { done: words won, start: errors before this word, word, guessed }.
import { MAX_ERRORS, baseLetter, newGame, guess, status } from './game.js';
import { pickWord } from './progress.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const words = (n) => plural(n, 'palavra', 'palavras');

export const newRun = (word) => ({ done: [], start: 0, word, guessed: [] });

/** The current word as a game.js state, already carrying the errors of the words before it. */
export const runGame = (run) => run.guessed.reduce(guess, { ...newGame(run.word), errors: run.start });

/** Returns the same run when the guess changes nothing. */
export function playRun(run, letter) {
  const before = runGame(run);
  const after = guess(before, letter);
  return after === before ? run : { ...run, guessed: after.guessed };
}

/** Moves on to the given word, but only from a won one: a hard word cannot be skipped. */
export function nextRunWord(run, word) {
  const game = runGame(run);
  return status(game) === 'won' ? { done: [...run.done, run.word], start: game.errors, word, guessed: [] } : run;
}

export const runScore = (run) => run.done.length + (status(runGame(run)) === 'won' ? 1 : 0);

const isList = (value) => Array.isArray(value) && value.every((v) => typeof v === 'string');
const isWord = (value) => typeof value === 'string' && value !== '' && [...value].every(baseLetter);

/** Saved text -> run, or null when there is none or it makes no sense. */
export function parseRun(text) {
  try {
    const { done, start, word, guessed } = JSON.parse(text);
    if (!isList(done) || !isWord(word) || !Array.isArray(guessed)) return null;
    if (!Number.isInteger(start) || start < 0 || start >= MAX_ERRORS) return null;
    const run = { done, start, word, guessed };
    return { ...run, guessed: runGame(run).guessed };
  } catch {
    return null;
  }
}

export const parseBest = (text) => (/^\d+$/.test(text) ? Number(text) : 0);

/** A word not won yet and not in use elsewhere (this run, or the free word under way), picked by the integer n. */
export function freshWord(list, won, inUse, n) {
  const free = list.filter((w) => !inUse.includes(w));
  return pickWord(free.length ? free : list, won, n);
}

export function runHint(run, best) {
  const game = run && runGame(run);
  const underWay = run && status(game) !== 'lost' && (run.done.length > 0 || run.guessed.length > 0);
  if (underWay) return `Em andamento: ${words(runScore(run))}, ${plural(MAX_ERRORS - game.errors, 'chance', 'chances')}.`;
  return best ? `Um boneco só para todas. Recorde: ${words(best)}.` : 'Acerte o máximo de palavras com um boneco só.';
}

/** The end panel after a word. best already includes this run. */
export function runEnd(run, best) {
  const game = runGame(run);
  const score = runScore(run);
  if (status(game) === 'won') {
    const left = MAX_ERRORS - game.errors;
    return { title: `Acertou! ${words(score)} até agora.`, note: left === 1 ? 'Resta 1 chance.' : `Restam ${left} chances.` };
  }
  const note = !best ? '' : score >= best ? 'É o seu recorde!' : `Seu recorde: ${words(best)}.`;
  return { title: `Fim do desafio: ${words(score)}.`, note };
}

export const runIntro = (run) => `Modo desafio: ${words(runScore(run))}`;
