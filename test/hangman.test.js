import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hangmanSvg } from '../src/hangman.js';

const bodyParts = (svg) => svg.split('<g')[2].match(/<(circle|line)\b/g)?.length ?? 0;

test('draws one body part per error, up to six', () => {
  for (let e = 0; e <= 6; e++) assert.equal(bodyParts(hangmanSvg(e)), e, `errors ${e}`);
});

test('clamps out-of-range errors instead of breaking', () => {
  assert.equal(bodyParts(hangmanSvg(-1)), 0);
  assert.equal(bodyParts(hangmanSvg(9)), 6);
});

test('gallows is always there, and the svg is standalone', () => {
  const svg = hangmanSvg(0, { width: 200, height: 240 });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /width="200" height="240"/);
  assert.equal(svg.split('<g')[1].match(/<line\b/g).length, 5);
});
