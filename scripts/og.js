// Renders a 1200x630 preview card to PNG: Satori lays out the card (text becomes paths, so no system fonts are
// needed on the build machine), resvg rasterizes it. The gallows comes from the same hangmanSvg the game uses.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { hangmanSvg } from '../src/hangman.js';

const require = createRequire(import.meta.url);
const font = (weight) => readFileSync(require.resolve(`@fontsource/nunito/files/nunito-latin-${weight}-normal.woff`));
const FONTS = [
  { name: 'Nunito', data: font(400), weight: 400, style: 'normal' },
  { name: 'Nunito', data: font(800), weight: 800, style: 'normal' },
];

export const COLORS = { paper: '#f6f1e7', ink: '#1f1b16', muted: '#5b5346', accent: '#c2410c', slot: '#d9cfbd' };

const h = (type, style, children = []) => ({ type, props: { style: { display: 'flex', ...style }, children } });
const dataUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

/** card: { headline, subline, length (number of letter slots, or null), errors, label } */
export function cardTree({ headline, subline, length, errors, label }) {
  const slots = Array.from({ length: length ?? 0 }, () =>
    h('div', { width: 56, height: 8, borderRadius: 4, background: COLORS.ink, marginRight: 14 }),
  );
  const gallows = { type: 'img', props: { src: dataUri(hangmanSvg(errors, { body: COLORS.accent })), width: 380, height: 456 } };
  return h('div', { width: 1200, height: 630, background: COLORS.paper, fontFamily: 'Nunito', alignItems: 'center', padding: '0 72px 0 48px' }, [
    h('div', { width: 420, justifyContent: 'center' }, [gallows]),
    h('div', { flexDirection: 'column', flex: 1, marginLeft: 32 }, [
      h('div', { fontSize: 30, fontWeight: 800, letterSpacing: 6, color: COLORS.accent }, ['FORCA']),
      h('div', { fontSize: 40, color: COLORS.muted, marginTop: 8 }, [label]),
      h('div', { marginTop: 40, marginBottom: 44 }, slots),
      h('div', { fontSize: 68, fontWeight: 800, color: COLORS.ink, lineHeight: 1.1 }, [headline]),
      h('div', { fontSize: 42, color: COLORS.muted, marginTop: 14 }, [subline]),
    ]),
  ]);
}

export async function renderCard(card) {
  const svg = await satori(cardTree(card), { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
