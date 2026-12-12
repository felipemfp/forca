// Writes dist/: the home page, one page per challenge result (/d/<length>-<outcome>/) and per run score (/r/<score>/),
// their preview images, and the game's static files. Every page is the same game shell; only the <head> preview tags differ, because
// WhatsApp reads those from the path and never sees the #fragment that carries the word.
//
//   node scripts/build.js            -> dist/
//   ORIGIN=https://example.dev node scripts/build.js
import { mkdirSync, rmSync, writeFileSync, readFileSync, cpSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ogCopy, runOgCopy, HOME_COPY, OUTCOMES } from '../src/share.js';
import { challengePath, runPath, RUN_PAGES } from '../src/challenge.js';
import { hangmanSvg } from '../src/hangman.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
export const LENGTHS = [6, 7, 8];
export const DEFAULT_ORIGIN = 'https://forca.felipemfp.dev';
const PNG_MAX = 300 * 1024;
const PNG_MAGIC = '89504e47';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Every page the build writes: the home plus one per (length, outcome) and one per run score. */
export function pages() {
  const list = [{ path: '/', image: 'home', copy: HOME_COPY, card: { ...HOME_COPY, length: 7, errors: 0, label: 'Palavras de 6 a 8 letras' } }];
  for (const length of LENGTHS) {
    for (const o of OUTCOMES) {
      const copy = ogCopy(length, o);
      list.push({
        path: challengePath(length, o),
        image: `${length}-${o}`,
        copy,
        card: { headline: copy.headline, subline: copy.subline, length, errors: o === 'x' ? 6 : o, label: `Palavra de ${length} letras` },
      });
    }
  }
  for (let score = 1; score <= RUN_PAGES; score++) {
    const copy = runOgCopy(score);
    list.push({ path: runPath(score), image: `r-${score}`, copy, card: { headline: copy.headline, subline: copy.subline, length: null, errors: 6, label: 'Modo desafio' } });
  }
  return list;
}

export function metaTags({ copy, url, image }) {
  return [
    `<title>${esc(copy.title)}</title>`,
    `<meta name="description" content="${esc(copy.description)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Forca">',
    '<meta property="og:locale" content="pt_BR">',
    `<meta property="og:title" content="${esc(copy.title)}">`,
    `<meta property="og:description" content="${esc(copy.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(copy.description)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n');
}

export function checkPng(name, png) {
  const magic = Buffer.from(png.subarray(0, 4)).toString('hex');
  if (magic !== PNG_MAGIC) throw new Error(`${name}: not a PNG`);
  if (png.length >= PNG_MAX) throw new Error(`${name}: ${png.length} bytes, over ${PNG_MAX}`);
}

export async function build({ out = join(ROOT, 'dist'), origin = DEFAULT_ORIGIN, render, log = () => {} } = {}) {
  render ??= (await import('./og.js')).renderCard;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'og'), { recursive: true });

  const shell = readFileSync(join(ROOT, 'site/index.html'), 'utf8');
  if (!shell.includes('<!-- meta -->')) throw new Error('site/index.html lost its <!-- meta --> marker');

  for (const page of pages()) {
    const png = await render(page.card);
    checkPng(page.image, png);
    writeFileSync(join(out, 'og', `${page.image}.png`), png);
    // The hash in the image URL busts WhatsApp's image cache whenever the card changes.
    const v = createHash('sha256').update(png).digest('hex').slice(0, 10);
    const html = shell.replace('<!-- meta -->', metaTags({ copy: page.copy, url: origin + page.path, image: `${origin}/og/${page.image}.png?v=${v}` }));
    const dir = join(out, page.path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
    log(`${page.path} ${png.length} bytes`);
  }

  writeFileSync(join(out, '404.html'), shell.replace('<!-- meta -->', metaTags({ copy: HOME_COPY, url: origin + '/', image: `${origin}/og/home.png` })));
  writeFileSync(join(out, 'favicon.svg'), hangmanSvg(6, { body: '#c2410c' }));
  cpSync(join(ROOT, 'site/style.css'), join(out, 'style.css'));
  mkdirSync(join(out, 'js'));
  for (const f of readdirSync(join(ROOT, 'src')).filter((f) => f.endsWith('.js'))) cpSync(join(ROOT, 'src', f), join(out, 'js', f));
  mkdirSync(join(out, 'fonts'));
  for (const w of [400, 800]) {
    const file = `nunito-latin-${w}-normal.woff2`;
    cpSync(require.resolve(`@fontsource/nunito/files/${file}`), join(out, 'fonts', file));
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = performance.now();
  const out = await build({ origin: process.env.ORIGIN || DEFAULT_ORIGIN, log: console.log });
  console.log(`built ${out} in ${Math.round(performance.now() - t)} ms`);
}
