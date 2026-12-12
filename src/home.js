// What to open for an address, and the copy of the home page's choices. Pure: app.js does the drawing.
import { parseHash, parseRunHash } from './challenge.js';
import { resultLine } from './share.js';

/**
 * A friend's link opens its word or run directly. Otherwise the history entry says which game was chosen, so reload and
 * the back button return to it; with no choice made, it is the home page.
 */
export function route(hash, historyState) {
  const challenge = parseHash(hash);
  if (challenge) return { view: 'challenge', challenge };
  const runLink = parseRunHash(hash);
  if (runLink) return { view: 'run', runLink };
  const mode = historyState?.mode;
  return { view: ['daily', 'run', 'free'].includes(mode) ? mode : 'home' };
}

export function dailyHint({ outcome, started }) {
  if (outcome !== null) return `Feita: ${resultLine(outcome)}`;
  return started ? 'Você já começou. Continue de onde parou.' : 'A mesma para todo mundo. Uma tentativa por dia.';
}

export function freeHint(started) {
  return started ? 'Você tem uma palavra em andamento.' : 'Jogue quantas quiser. As que você acertou não voltam.';
}
