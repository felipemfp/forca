// Builds into a temp dir with a fake renderer (real rendering takes seconds; the real build checks every PNG itself).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, pages, checkPng } from '../scripts/build.js';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
let out;
const cards = [];

before(async () => {
  out = await build({ out: mkdtempSync(join(tmpdir(), 'forca-build-')), origin: 'https://example.dev', render: async (c) => (cards.push(c), PNG) });
});
after(() => rmSync(out, { recursive: true, force: true }));

const og = (html, prop) => html.match(new RegExp(`<meta property="og:${prop}" content="([^"]*)">`))?.[1];

test('52 pages: home, 3 lengths x 7 outcomes and 30 run scores, each with its own image', () => {
  assert.equal(pages().length, 52);
  assert.equal(readdirSync(join(out, 'og')).length, 52);
  assert.equal(readdirSync(join(out, 'd')).length, 21);
  for (const l of [6, 7, 8]) for (const o of [0, 1, 2, 3, 4, 5, 'x']) assert.ok(existsSync(join(out, 'd', `${l}-${o}`, 'index.html')), `${l}-${o}`);
  assert.ok(!existsSync(join(out, 'd', '7-6')));
  for (const s of [1, 15, 30]) assert.ok(existsSync(join(out, 'r', String(s), 'index.html')), `r/${s}`);
  assert.equal(readdirSync(join(out, 'r')).length, 30);
});

test('every page has absolute og tags pointing at its own existing image', () => {
  for (const p of pages()) {
    const html = readFileSync(join(out, p.path, 'index.html'), 'utf8');
    assert.equal(og(html, 'url'), `https://example.dev${p.path}`);
    const image = og(html, 'image');
    assert.match(image, new RegExp(`^https://example\\.dev/og/${p.image}\\.png\\?v=[0-9a-f]{10}$`));
    assert.ok(existsSync(join(out, 'og', `${p.image}.png`)));
    assert.equal(og(html, 'title'), p.copy.title);
    assert.ok(!html.includes('<!-- meta -->'));
  }
});

test('challenge page preview shows length and result, game shell intact', () => {
  const html = readFileSync(join(out, 'd/7-2/index.html'), 'utf8');
  assert.match(og(html, 'title'), /7 letras/);
  assert.match(og(html, 'description'), /2 erros/);
  assert.match(html, /<script type="module" src="\/js\/app\.js">/);
  assert.match(html, /id="keyboard"/);
});

test('lost card draws the full body, won cards draw the errors', () => {
  const byLabel = (l, e) => cards.find((c) => c.length === l && c.errors === e);
  assert.ok(byLabel(8, 6), 'lost 8-letter card has 6 errors');
  assert.equal(cards.find((c) => c.headline === 'Não consegui.' && c.length === 6).errors, 6);
  assert.ok(byLabel(7, 3));
});

test('static files are copied: js modules, css, fonts, favicon, 404', () => {
  for (const f of ['js/app.js', 'js/game.js', 'js/challenge.js', 'js/share.js', 'js/hangman.js', 'style.css', 'favicon.svg', '404.html', 'fonts/nunito-latin-800-normal.woff2']) {
    assert.ok(existsSync(join(out, f)), f);
  }
});

test('checkPng rejects non-PNG and oversized images', () => {
  assert.throws(() => checkPng('a', Buffer.from('GIF89a')), /not a PNG/);
  assert.throws(() => checkPng('b', Buffer.concat([PNG, Buffer.alloc(300 * 1024)])), /over/);
  assert.doesNotThrow(() => checkPng('c', PNG));
});
