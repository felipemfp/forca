// The gallows drawing as an SVG string. The same function draws the game screen and the preview images,
// so the picture in the WhatsApp preview is the picture in the game.
import { MAX_ERRORS } from './game.js';

// One body part per error, in the order they appear.
const PARTS = [
  '<circle cx="140" cy="78" r="20"/>', // head
  '<line x1="140" y1="98" x2="140" y2="158"/>', // body
  '<line x1="140" y1="112" x2="114" y2="138"/>', // left arm
  '<line x1="140" y1="112" x2="166" y2="138"/>', // right arm
  '<line x1="140" y1="158" x2="118" y2="196"/>', // left leg
  '<line x1="140" y1="158" x2="162" y2="196"/>', // right leg
];

const GALLOWS = [
  '<line x1="20" y1="226" x2="120" y2="226"/>',
  '<line x1="50" y1="226" x2="50" y2="20"/>',
  '<line x1="50" y1="20" x2="140" y2="20"/>',
  '<line x1="50" y1="56" x2="86" y2="20"/>',
  '<line x1="140" y1="20" x2="140" y2="58"/>',
];

export function hangmanSvg(errors, { gallows = '#5b5346', body = '#1f1b16', width, height, title = '' } = {}) {
  const n = Math.max(0, Math.min(MAX_ERRORS, errors));
  const size = width ? ` width="${width}" height="${height}"` : '';
  const label = title ? `<title>${title}</title>` : '';
  // The box starts at -7 so that the drawing, which spans x 16 to 170, sits in its middle.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-7 0 200 240"${size} role="img" aria-label="${title}">${label}` +
    `<g fill="none" stroke-width="8" stroke-linecap="round" stroke="${gallows}">${GALLOWS.join('')}</g>` +
    `<g fill="none" stroke-width="8" stroke-linecap="round" stroke="${body}">${PARTS.slice(0, n).join('')}</g>` +
    '</svg>'
  );
}
