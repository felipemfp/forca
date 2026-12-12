// Browser glue: reads the challenge from the URL, draws the state, wires the keyboard and the share buttons.
// The rules live in game.js, the link in challenge.js, the copy in share.js; this file only connects them to the DOM.
import { MAX_ERRORS, baseLetter, newGame, guess, status, mask, wrongLetters, outcome } from './game.js';
import { challengeUrl, cleanName } from './challenge.js';
import { shareText, whatsappUrl, resultLine } from './share.js';
import { hangmanSvg } from './hangman.js';
import { WORDS } from './words.js';
import { parseWon, mergeWon, pickWord, scoreLine } from './progress.js';
import { gameDate, dailyWord, dayLabel, parseDaily, syncDaily, saveDaily, linkDay } from './daily.js';
import { createStorage } from './storage.js';
import { route, dailyHint, freeHint } from './home.js';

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

let state; // null on the home page
let freeGame = null; // the free word being played, kept while the player visits the home page
const linkGames = new Map(); // word -> game from a link, finished ones too, so leaving and coming back is not a new try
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
  if (!state || !isDaily()) return false;
  // Compare after replaying: bad letters in the saved text are dropped there, and must not look like news forever.
  const saved = replay(state.word, syncDaily(storage.get(DAILY_KEY), today, state.guessed));
  if (saved.guessed.join() === state.guessed.join()) return false;
  state = saved;
  render();
  return true;
}

/** Draws whatever the address and the history entry ask for: the home page or one of the games. */
function open() {
  today = gameDate();
  const { view, challenge } = route(location.hash, history.state);
  // A broken link, or a /d/ page opened without its #, becomes the home page at the home address.
  if (!challenge && (location.hash || location.pathname !== '/')) history.replaceState(history.state, '', '/');
  if (!challenge) document.title = 'Forca';
  challenger = challenge ? { name: challenge.name } : null;
  $('home').hidden = view !== 'home';
  $('game').hidden = view === 'home';
  if (view === 'home') {
    state = null;
    renderHome();
    return;
  }
  if (challenge) today = linkDay(storage.get(DAILY_KEY), challenge.word, today);
  // The parked free word may have been won since, in another tab or through a link.
  if (freeGame && won().includes(freeGame.word)) freeGame = null;
  const daily = dailyGame();
  if (view === 'daily') state = daily;
  else if (view === 'free') state = freeGame ??= newGame(randomWord());
  else state = challenge.word === daily.word ? daily : linkGames.get(challenge.word) ?? newGame(challenge.word);
  renderIntro();
  render();
}

/** Goes to a game ('daily' or 'free') or to the home page (null), as a step the back button can undo. */
function goTo(mode) {
  // One free word after another is the same place: without this, leaving would take one "back" per word played.
  const samePlace = !challenger && (history.state?.mode ?? null) === mode;
  history[samePlace ? 'replaceState' : 'pushState'](mode && { mode }, '', '/');
  arrive();
}

/** Opens a view the player moved to: says which one, and puts keyboard and screen reader users at its start. */
function arrive() {
  open();
  $('announce').textContent = !state ? 'Página inicial.' : $('challenge').hidden ? 'Palavra livre.' : `${$('challenge').textContent}.`;
  $(state ? 'back' : 'play-daily').focus({ preventScroll: true });
}

function renderHome() {
  today = gameDate();
  const daily = dailyGame();
  $('daily-title').textContent = `Palavra do dia ${dayLabel(today)}`;
  $('daily-hint').textContent = dailyHint({ outcome: outcome(daily), started: daily.guessed.length > 0 });
  $('free-hint').textContent = freeHint(Boolean(freeGame?.guessed.length));
  $('home-score').textContent = scoreLine(won().length);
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
  if (!state || adoptOtherTab()) return;
  const before = state;
  state = guess(state, letter);
  if (state === before) return;
  if (challenger && !isDaily()) linkGames.set(state.word, state);
  if (before === freeGame) freeGame = status(state) === 'playing' ? state : null;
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
    // Focus lands on a button that leads back, so a held Enter would bounce between the two views.
    if (e.repeat && e.key === 'Enter' && e.target instanceof HTMLButtonElement) return e.preventDefault();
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
  $('home-art').innerHTML = hangmanSvg(MAX_ERRORS);
  $('play-daily').addEventListener('click', () => goTo('daily'));
  $('play-free').addEventListener('click', () => goTo('free'));
  $('back').addEventListener('click', () => goTo(null));
  $('again').addEventListener('click', () => goTo('free'));
  // Back and forward, and also a challenge link opened in this same tab (a new # fires popstate too).
  window.addEventListener('popstate', arrive);
  // Phones keep the tab alive for days: on a new day, yesterday's word gives way to the home page, unless under way.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (!state) renderHome();
    else if (dayIsOver() && isDaily() && !challenger && (status(state) !== 'playing' || !state.guessed.length)) goTo(null);
    else adoptOtherTab();
  });
  window.addEventListener('storage', () => (state ? adoptOtherTab() : renderHome()));
}

wire();
open();
