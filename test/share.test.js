import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultLine, shareText, runShareText, runOgCopy, whatsappUrl, ogCopy, OUTCOMES } from '../src/share.js';

const URL_ = 'https://forca.felipemfp.dev/d/7-2/#abc.def';

test('result line per outcome, with singular and plural', () => {
  assert.equal(resultLine(0), 'acertei sem errar nenhuma letra 🎯');
  assert.equal(resultLine(1), 'acertei com 1 erro 🟥⬜⬜⬜⬜⬜');
  assert.equal(resultLine(2), 'acertei com 2 erros 🟥🟥⬜⬜⬜⬜');
  assert.equal(resultLine(6), undefined);
  assert.equal(resultLine('x'), 'não consegui 😵');
});

test('challenge text names the length and carries the link on its own', () => {
  const t = shareText({ length: 7, outcome: 2, url: URL_ });
  assert.match(t, /palavra de 7 letras/);
  assert.match(t, /acertei com 2 erros/);
  assert.ok(t.endsWith(URL_), t);
});

test('reply text names who challenged', () => {
  const t = shareText({ length: 7, outcome: 'x', url: URL_, challenger: 'Zé' });
  assert.match(t, /^Respondi o desafio de Zé/);
  assert.match(t, /não consegui/);
  assert.ok(t.endsWith(URL_));
});

test('reply without a challenger name falls back to a plain challenge', () => {
  assert.equal(shareText({ length: 7, outcome: 1, url: URL_, challenger: '' }), shareText({ length: 7, outcome: 1, url: URL_ }));
});

test('whatsapp link encodes the # so the fragment survives inside the text', () => {
  const w = whatsappUrl(`oi ${URL_}`);
  assert.ok(w.startsWith('https://wa.me/?text='));
  assert.ok(w.includes('%23abc.def'));
  assert.equal(new URL(w).searchParams.get('text'), `oi ${URL_}`);
});

test('OUTCOMES lists the 7 page outcomes: won with 0-5 errors, or lost (6 errors)', () => {
  assert.deepEqual(OUTCOMES, [0, 1, 2, 3, 4, 5, 'x']);
});

test('og copy exists for every page and never reveals more than length and result', () => {
  for (const length of [6, 7, 8]) {
    for (const outcome of OUTCOMES) {
      const c = ogCopy(length, outcome);
      assert.match(c.title, new RegExp(`${length} letras`));
      assert.ok(c.description.length > 10 && c.description.length < 120, c.description);
      assert.ok(c.headline && c.subline, JSON.stringify(c));
    }
  }
  assert.match(ogCopy(7, 'x').description, /Não consegui/);
  assert.match(ogCopy(7, 0).description, /sem errar/);
});

const DAILY_BASE = { length: 8, outcome: 1, url: 'https://x.dev/d/8-1/#abc' };

test('word of the day message says which day it is, with the link still last', () => {
  const t = shareText({ ...DAILY_BASE, day: '12/12' });
  assert.match(t, /^Forca do dia 12\/12: palavra de 8 letras, acertei com 1 erro/);
  assert.ok(t.endsWith(DAILY_BASE.url));
});

test('reply on the word of the day keeps both the challenger and the day', () => {
  assert.match(shareText({ ...DAILY_BASE, day: '12/12', challenger: 'Zé' }), /^Respondi o desafio de Zé na Forca do dia 12\/12: /);
});

test('the challenge run message says the words are the same, and a reply compares the scores', () => {
  const url = 'https://x.dev/r/1/#a.b.1';
  assert.equal(runShareText({ score: 1, url }), `Modo desafio da Forca: acertei 1 palavra com um boneco só 💀\nAs palavras são as mesmas para você. Duvido passar disso:\n${url}`);
  assert.equal(runShareText({ score: 7, url, rival: { name: 'Ana', score: 5 } }), `Respondi o desafio de Ana na Forca: acertei 7 palavras, contra 5.\nAs palavras são as mesmas. Sua vez:\n${url}`);
  assert.match(runShareText({ score: 7, url, rival: { name: '', score: 5 } }), /^Respondi o desafio da Forca: acertei 7 palavras, contra 5\./);
});

test('run preview copy: singular, plural and the open-ended last page', () => {
  assert.equal(runOgCopy(1).headline, 'Acertei 1 palavra.');
  assert.equal(runOgCopy(12).headline, 'Acertei 12 palavras.');
  assert.equal(runOgCopy(30).headline, 'Acertei 30 ou mais.'); // the longer form does not fit the image
  assert.match(runOgCopy(30).description, /^Acertei 30 palavras ou mais com um boneco só/);
});
