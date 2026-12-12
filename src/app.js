// Browser glue: reads the challenge from the URL, draws the state, wires the keyboard and the share buttons.
// The rules live in game.js, the link in challenge.js, the copy in share.js; this file only connects them to the DOM.
import { MAX_ERRORS, baseLetter, newGame, guess, status, mask, wrongLetters, outcome } from './game.js';
import { parseHash, challengeUrl, cleanName } from './challenge.js';
import { shareText, whatsappUrl, resultLine } from './share.js';
import { hangmanSvg } from './hangman.js';
import { WORDS } from './words.js';
import { parseWon, mergeWon, pickWord, scoreLine } from './progress.js';
import { gameDate, dailyWord, dayLabel, parseDaily, syncDaily, saveDaily } from './daily.js';
import { createStorage } from './storage.js';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const NAME_KEY = 'forca:name';
const WON_KEY = 'forca:won';
const DAILY_KEY = 'forca:daily';
const $ = (id) => document.getElementById(id);

const storage = createStorage(() => localStorage);

// Read from storage every time: another tab may have won words since.
const won = () => parseWon(storage.get(WON_KEY));

function randomWord() {
  return pickWord(WORDS, won(), crypto.getRandomValues(new Uint32Array(1))[0]);
}

let state;
let today; // the game day this game started on, so a game that crosses midnight stays on its word
let challenger = null; // { name } when this game came from someone's link

// The word alone decides it: a friend's link to today's word is the word of the day too, with the same single try.
const isDaily = () => state.word === dailyWord(today);
const dayIsOver = () => gameDate() !== today;

const replay = (word, guessed) => guessed.reduce(guess, newGame(word));

function dailyGame() {
  return replay(dailyWord(today), parseDaily(storage.get(DAILY_KEY), today));
}

/** Redraws if another tab has played today's word since; returns whether it did. Keeps it to one try per day. */
function adoptOtherTab() {
  if (!isDaily()) return false;
  // Compare after replaying: bad letters in the saved text are dropped there, and must not look like news forever.
  const saved = replay(state.word, syncDaily(storage.get(DAILY_KEY), today, state.guessed));
  if (saved.guessed.join() === state.guessed.join()) return false;
  state = saved;
  render();
  return true;
}

/** mode: 'daily' or 'free'. Without one, a link's word comes first, then today's word until it is finished. */
function start(mode) {
  today = gameDate();
  const challenge = parseHash(location.hash);
  // A broken link, or a /d/ page opened without its #, becomes a plain game at the home URL.
  if (!challenge && (location.hash || location.pathname !== '/')) history.replaceState(null, '', '/');
  challenger = challenge ? { name: challenge.name } : null;
  if (!challenge) document.title = 'Forca';
  const daily = dailyGame();
  if (challenge) state = challenge.word === daily.word ? daily : newGame(challenge.word);
  else if (mode === 'daily' || (mode !== 'free' && status(daily) === 'playing')) state = daily;
  else state = newGame(randomWord());
  renderIntro();
  render();
}

/** Leaves the current game (and any challenge link) for a word of the day or a free word. */
function switchTo(mode) {
  history.replaceState(null, '', '/');
  start(mode);
  $('announce').textContent = mode === 'daily' ? 'Palavra do dia.' : 'Nova palavra.';
}

function renderIntro() {
  const el = $('challenge');
  el.hidden = !challenger && !isDaily();
  const what = isDaily() ? `palavra do dia ${dayLabel(today)}` : `palavra de ${[...state.word].length} letras`;
  if (challenger) {
    el.innerHTML = `${challenger.name ? '<strong></strong> te desafiou' : 'Te desafiaram'}: ${what}`;
    if (challenger.name) el.querySelector('strong').textContent = challenger.name;
  } else {
    el.textContent = what[0].toUpperCase() + what.slice(1);
  }
}

function render() {
  const s = status(state);
  const over = s !== 'playing';
  $('score').textContent = scoreLine(won().length);
  $('mode').textContent = isDaily() && !dayIsOver() ? 'Palavra livre' : 'Palavra do dia';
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

  document.querySelector('.app').classList.toggle('over', over);
  $('keyboard').hidden = over;
  $('end').hidden = !over;
  if (over) renderEnd();
}

function myName() {
  return cleanName($('name').value);
}

function currentShare() {
  const url = challengeUrl(location.origin, { word: state.word, name: myName(), outcome: outcome(state) });
  return shareText({ length: [...state.word].length, outcome: outcome(state), url, challenger: challenger?.name, day: isDaily() ? dayLabel(today) : undefined });
}

function renderEnd() {
  const o = outcome(state);
  const line = resultLine(o);
  $('result').textContent = line[0].toUpperCase() + line.slice(1);
  const input = $('name');
  if (!input.value) input.value = storage.get(NAME_KEY);
  $('whatsapp').textContent = challenger ? 'Responder no WhatsApp' : 'Desafiar no WhatsApp';
  $('tomorrow').hidden = !isDaily();
  $('tomorrow').textContent = dayIsOver() ? 'Já tem palavra do dia nova.' : 'Amanhã tem outra palavra do dia.';
  $('more').hidden = typeof navigator.share !== 'function';
  updateShare();
}

function updateShare() {
  $('whatsapp').href = whatsappUrl(currentShare());
}

function play(letter) {
  if (adoptOtherTab()) return;
  const before = state;
  state = guess(state, letter);
  if (state === before) return;
  const l = baseLetter(letter);
  const s = status(state);
  if (isDaily()) storage.set(DAILY_KEY, saveDaily(storage.get(DAILY_KEY), today, state.guessed));
  if (s === 'won') storage.set(WON_KEY, JSON.stringify(mergeWon(won(), [state.word])));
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
  $('again').addEventListener('click', () => switchTo('free'));
  $('mode').addEventListener('click', () => switchTo(isDaily() && !dayIsOver() ? 'free' : 'daily'));
  window.addEventListener('hashchange', () => start());
  // Phones keep the tab alive for days: coming back on a new day brings the new word, unless a game is under way.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const idle = status(state) !== 'playing' || (isDaily() && !challenger && !state.guessed.length);
    if (dayIsOver() && idle) switchTo('daily');
    else adoptOtherTab();
  });
  window.addEventListener('storage', adoptOtherTab);
}

wire();
start();
