// Browser glue: reads the challenge from the URL, draws the state, wires the keyboard and the share buttons.
// The rules live in game.js, the link in challenge.js, the copy in share.js; this file only connects them to the DOM.
import { MAX_ERRORS, baseLetter, newGame, guess, status, mask, wrongLetters, outcome } from './game.js';
import { parseHash, challengeUrl, cleanName } from './challenge.js';
import { shareText, whatsappUrl, resultLine } from './share.js';
import { hangmanSvg } from './hangman.js';
import { WORDS } from './words.js';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const NAME_KEY = 'forca:name';
const $ = (id) => document.getElementById(id);

const storage = {
  get(key) { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode: ask again next time */ } },
};

function randomWord() {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return WORDS[n % WORDS.length];
}

let state;
let challenger = null; // { name } when this game came from someone's link

function start() {
  const challenge = parseHash(location.hash);
  // A broken link, or a /d/ page opened without its #, becomes a plain game at the home URL.
  if (!challenge && (location.hash || location.pathname !== '/')) history.replaceState(null, '', '/');
  challenger = challenge ? { name: challenge.name } : null;
  if (!challenge) document.title = 'Forca';
  state = newGame(challenge ? challenge.word : randomWord());
  renderChallenge();
  render();
}

function renderChallenge() {
  const el = $('challenge');
  el.hidden = !challenger;
  if (!challenger) return;
  const who = challenger.name ? `<strong></strong> te desafiou` : 'Te desafiaram';
  el.innerHTML = `${who}: palavra de ${[...state.word].length} letras`;
  if (challenger.name) el.querySelector('strong').textContent = challenger.name;
}

function render() {
  const s = status(state);
  const over = s !== 'playing';
  $('gallows').innerHTML = hangmanSvg(state.errors, { body: s === 'lost' ? '#c2410c' : '#1f1b16' });
  const left = MAX_ERRORS - state.errors;
  $('lives').textContent = over ? '' : `${left} ${left === 1 ? 'chance' : 'chances'}`;
  $('wrong').textContent = wrongLetters(state).join(' ');

  const word = $('word');
  word.replaceChildren(...mask(state).map(({ char, revealed }) => {
    const slot = document.createElement('span');
    slot.className = 'slot' + (!revealed && s === 'lost' ? ' missed' : '');
    slot.textContent = revealed || s === 'lost' ? char : '';
    return slot;
  }));
  $('word-sr').textContent = 'Palavra: ' + mask(state).map((c) => (c.revealed || s === 'lost' ? c.char : 'vazio')).join(', ');

  for (const key of document.querySelectorAll('.key')) {
    const l = key.dataset.letter;
    const used = state.guessed.includes(l);
    key.disabled = used || over;
    key.classList.toggle('hit', used && !wrongLetters(state).includes(l));
    key.classList.toggle('miss', used && wrongLetters(state).includes(l));
  }

  $('keyboard').hidden = over;
  $('end').hidden = !over;
  if (over) renderEnd();
}

function myName() {
  return cleanName($('name').value);
}

function currentShare() {
  const url = challengeUrl(location.origin, { word: state.word, name: myName(), outcome: outcome(state) });
  return shareText({ length: [...state.word].length, outcome: outcome(state), url, challenger: challenger?.name });
}

function renderEnd() {
  const o = outcome(state);
  const line = resultLine(o);
  $('result').textContent = line[0].toUpperCase() + line.slice(1);
  const input = $('name');
  if (!input.value) input.value = storage.get(NAME_KEY);
  $('whatsapp').textContent = challenger ? 'Responder no WhatsApp' : 'Desafiar no WhatsApp';
  $('more').hidden = typeof navigator.share !== 'function';
  updateShare();
}

function updateShare() {
  $('whatsapp').href = whatsappUrl(currentShare());
}

function play(letter) {
  const before = state;
  state = guess(state, letter);
  if (state === before) return;
  const l = baseLetter(letter);
  const s = status(state);
  $('announce').textContent =
    s === 'won' ? 'Você acertou!' : s === 'lost' ? `Fim de jogo. A palavra era ${state.word}.` :
    wrongLetters(state).includes(l) ? `${l.toUpperCase()}: não tem` : `${l.toUpperCase()}: tem`;
  const pressed = document.activeElement;
  render();
  if (s !== 'playing') $('end').querySelector('.btn.primary').focus({ preventScroll: true });
  // The pressed key is now disabled and would drop focus to the page; keep keyboard users on the keyboard.
  else if (pressed?.classList.contains('key')) document.querySelector('.key:not(:disabled)')?.focus({ preventScroll: true });
}

function buildKeyboard() {
  $('keyboard').replaceChildren(...ROWS.map((row) => {
    const div = document.createElement('div');
    div.className = 'keyrow';
    div.append(...[...row].map((l) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.dataset.letter = l;
      b.textContent = l;
      b.setAttribute('aria-label', `Letra ${l.toUpperCase()}`);
      return b;
    }));
    return div;
  }));
  $('keyboard').addEventListener('click', (e) => {
    const key = e.target.closest('.key');
    if (key) play(key.dataset.letter);
  });
}

async function copy() {
  const text = currentShare();
  const btn = $('copy');
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copiado!';
  } catch {
    window.prompt('Copie a mensagem:', text);
  }
  setTimeout(() => { btn.textContent = 'Copiar mensagem'; }, 2000);
}

function wire() {
  buildKeyboard();
  $('copy').textContent = 'Copiar mensagem';
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
    if (baseLetter(e.key)) play(e.key);
  });
  $('name').addEventListener('input', () => {
    storage.set(NAME_KEY, myName());
    updateShare();
  });
  $('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  $('copy').addEventListener('click', copy);
  $('more').addEventListener('click', () => navigator.share({ text: currentShare() }).catch(() => {}));
  $('again').addEventListener('click', () => {
    history.replaceState(null, '', '/');
    start();
    $('announce').textContent = 'Nova palavra.';
  });
  window.addEventListener('hashchange', start);
}

wire();
start();
