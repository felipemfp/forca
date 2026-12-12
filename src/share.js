// Every piece of copy that leaves the game: the WhatsApp message and the preview of each challenge page.
import { MAX_ERRORS } from './game.js';

/** Page outcomes: won with 0-5 errors, or lost ('x', the 6th error). */
export const OUTCOMES = [0, 1, 2, 3, 4, 5, 'x'];

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const bar = (errors) => '🟥'.repeat(errors) + '⬜'.repeat(MAX_ERRORS - errors);

export function resultLine(outcome) {
  if (outcome === 'x') return 'não consegui 😵';
  if (outcome === 0) return 'acertei sem errar nenhuma letra 🎯';
  if (!OUTCOMES.includes(outcome)) return undefined;
  return `acertei com ${plural(outcome, 'erro', 'erros')} ${bar(outcome)}`;
}

/**
 * The message sent to WhatsApp. The link goes last, on its own, so WhatsApp builds the preview from it.
 * day ("12/12") is set when this is the word of the day.
 */
export function shareText({ length, outcome, url, challenger, day }) {
  const line = resultLine(outcome);
  const game = day ? `Forca do dia ${day}` : 'Forca';
  if (challenger) return `Respondi o desafio de ${challenger} na ${game}: ${line}.\nPalavra de ${length} letras. Sua vez:\n${url}`;
  return `${game}: palavra de ${length} letras, ${line}.\nDuvido você acertar:\n${url}`;
}

/** The message for a finished challenge run. It links to the home page: the run has no word of its own to pass on. */
export function runShareText({ score, url }) {
  return `Modo desafio da Forca: acertei ${plural(score, 'palavra', 'palavras')} com um boneco só 💀\nDuvido você passar disso:\n${url}`;
}

export function whatsappUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Preview copy for /d/<length>-<outcome>/. Shows only the length and the result, never the word. */
export function ogCopy(length, outcome) {
  const title = `Desafio na Forca: palavra de ${length} letras`;
  if (outcome === 'x') {
    return { title, description: 'Não consegui adivinhar. Será que você consegue?', headline: 'Não consegui.', subline: 'Será que você consegue?' };
  }
  if (outcome === 0) {
    return { title, description: 'Acertei sem errar nenhuma letra. Duvido você fazer igual.', headline: 'Acertei sem errar!', subline: 'Duvido você fazer igual.' };
  }
  const errors = plural(outcome, 'erro', 'erros');
  return { title, description: `Acertei com ${errors}. Consegue fazer melhor?`, headline: `Acertei com ${errors}.`, subline: 'Consegue fazer melhor?' };
}

export const HOME_COPY = {
  title: 'Forca: desafie seus amigos',
  description: 'Adivinhe a palavra de 6 a 8 letras e mande o desafio no WhatsApp.',
  headline: 'Adivinhe a palavra.',
  subline: 'Depois desafie seus amigos.',
};
