// The challenge link: /d/<length>-<outcome>/#<word>.<name>, outcome 0-5 (errors when won) or x (lost at 6 errors).
// The path picks one of the pre-built pages, so it decides the WhatsApp preview. The fragment carries the word and
// the challenger's name; browsers never send it to the server, so it never shows up in a preview.
// The word is XOR-ed and base64url-encoded only so it is not readable at a glance. It is not secret.

const KEY = new TextEncoder().encode('forca');
const WORD_RE = /^[a-záàâãéêíóôõúç]{6,8}$/u;
const NAME_MAX = 20;

function toBase64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('not base64url');
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const xor = (bytes) => bytes.map((b, i) => b ^ KEY[i % KEY.length]);
const decodeUtf8 = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);

// The name comes from someone else's link and is quoted in the reply message before our link. WhatsApp previews
// the first link in a message, so a name must never be able to look like one: drop . / : @ outright.
export function cleanName(name) {
  const text = String(name ?? '').replace(/[\p{Cc}./:@]/gu, '').trim();
  return [...text].slice(0, NAME_MAX).join('');
}

export function encodeChallenge({ word, name }) {
  const w = toBase64Url(xor(new TextEncoder().encode(word.normalize('NFC'))));
  const n = cleanName(name);
  return n ? `${w}.${toBase64Url(new TextEncoder().encode(n))}` : w;
}

/** { word, name } or null for anything that is not a valid challenge. Never throws. */
export function decodeChallenge(payload) {
  if (typeof payload !== 'string' || !payload) return null;
  const parts = payload.split('.');
  if (parts.length > 2) return null;
  try {
    const word = decodeUtf8(xor(fromBase64Url(parts[0]))).normalize('NFC');
    if (!WORD_RE.test(word)) return null;
    const name = parts[1] === undefined ? '' : cleanName(decodeUtf8(fromBase64Url(parts[1])));
    return { word, name };
  } catch {
    return null;
  }
}

export function parseHash(hash) {
  return decodeChallenge(String(hash ?? '').replace(/^#/, ''));
}

export function challengePath(length, outcome) {
  const okLength = [6, 7, 8].includes(length);
  const okOutcome = outcome === 'x' || (Number.isInteger(outcome) && outcome >= 0 && outcome < 6);
  if (!okLength || !okOutcome) throw new RangeError(`no page for ${length}-${outcome}`);
  return `/d/${length}-${outcome}/`;
}

export function challengeUrl(origin, { word, name, outcome }) {
  return `${origin}${challengePath([...word.normalize('NFC')].length, outcome)}#${encodeChallenge({ word, name })}`;
}
