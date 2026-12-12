// The challenge run: as many words as possible with one doll. Errors carry over from word to word, and each win gives
// one back. A run is plain data, saved as JSON: { done: words won, start: errors before this word, word, guessed },
// plus seq, the words of the link, when it came from one.
import { MAX_ERRORS, baseLetter, newGame, guess, status } from './game.js';
import { pickWord } from './progress.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const words = (n) => plural(n, 'palavra', 'palavras');

export const newRun = (word) => ({ done: [], start: 0, word, guessed: [] });

/** A run that plays the words of a link, in their order. */
export const linkRun = (seq) => ({ ...newRun(seq[0]), seq });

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
  return status(game) === 'won' ? { ...run, done: [...run.done, run.word], start: Math.max(0, game.errors - 1), word, guessed: [] } : run;
}

export const runScore = (run) => run.done.length + (status(runGame(run)) === 'won' ? 1 : 0);

const isList = (value) => Array.isArray(value) && value.every((v) => typeof v === 'string');
const isWord = (value) => typeof value === 'string' && value !== '' && [...value].every(baseLetter);

export const playedWords = (run) => [...run.done, run.word];

const sameStart = (a, b) => (a.length < b.length ? a.every((w, i) => w === b[i]) : b.every((w, i) => w === a[i]));

/** The words to pass on: the longest known version of the sequence, so a reply never drops words the link had. */
export function sequence(run, linkWords = []) {
  return [run.seq ?? [], playedWords(run), linkWords].reduce((a, b) => (b.length > a.length ? b : a));
}

function readRun(value) {
  if (!value || typeof value !== 'object') return null;
  const { done, start, word, guessed, seq } = value;
  if (!isList(done) || !isWord(word) || !Array.isArray(guessed)) return null;
  if (!Number.isInteger(start) || start < 0 || start >= MAX_ERRORS) return null;
  const run = { done, start, word, guessed };
  if (seq !== undefined) {
    if (!isList(seq) || !seq.length || !seq.every(isWord) || !sameStart(seq, playedWords(run))) return null;
    run.seq = seq;
  }
  return { ...run, guessed: runGame(run).guessed };
}

function parseJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

/** Saved text -> run, or null when there is none or it makes no sense. */
export const parseRun = (text) => readRun(parseJson(text));

// Runs that were shared or came from a link are kept apart from the player's own, and several at a time: opening a
// friend's link must not erase the run under way, and opening it again must not be a new try with known words.
const LINK_RUNS_MAX = 500;

export function parseLinkRuns(text) {
  const list = parseJson(text);
  return Array.isArray(list) ? list.map(readRun).filter((run) => run?.seq) : [];
}

/** The saved run on these words. A reply carries the same sequence, perhaps longer, so a common start is enough. */
export const findLinkRun = (runs, words) => [...runs].reverse().find((run) => sameStart(sequence(run), words));

export function keepLinkRun(runs, run) {
  const old = findLinkRun(runs, sequence(run));
  return [...runs.filter((r) => r !== old), run].slice(-LINK_RUNS_MAX);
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

function versus(score, { name, score: theirs }) {
  if (score > theirs) return `Você passou ${name || 'quem te desafiou'}, que fez ${theirs}!`;
  if (score === theirs) return `Empate com ${name || 'quem te desafiou'}.`;
  return `${name || 'Quem te desafiou'} fez ${theirs}.`;
}

/** The end panel after a word. best already includes this run; rival ({ name, score }) is who sent the link, if any. */
export function runEnd(run, best, rival) {
  const game = runGame(run);
  const score = runScore(run);
  if (status(game) === 'won') return { title: `Acertou! ${words(score)} até agora.`, note: game.errors ? 'Você recuperou uma chance.' : '' };
  const note = rival ? versus(score, rival) : !best ? '' : score >= best ? 'É o seu recorde!' : `Seu recorde: ${words(best)}.`;
  return { title: `Fim do desafio: ${words(score)}.`, note };
}

export function runIntro(run, rival) {
  const score = runScore(run);
  if (!rival) return `Modo desafio: ${words(score)}`;
  return `${rival.name ? `${rival.name} fez` : 'Passe de'} ${words(rival.score)}. Você: ${score}`;
}
