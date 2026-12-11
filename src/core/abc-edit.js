// Einzelne Noten im ABC-Text ändern (für „Noten antippen“ im Akkord-Modus, ui/abc-tap.js): höher,
// tiefer, Länge, Punkt, Vorzeichen, Note ↔ Pause, löschen, Note oder Taktstrich danach einfügen.
// Reine Textlogik: Eingabe ist ein Ausschnitt aus einer Notenzeile (eine Note, wie abcjs sie meldet –
// mit Akkord "G" und Verzierungen davor, Bindebogen dahinter), Ausgabe der neue Ausschnitt.

import { t } from '../i18n/index.js';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// eine Note bzw. Pause: Vorzeichen, Ton, Oktave, Länge
const NOTE = /(\^\^|\^|__|_|=)?([A-Ga-gzx])([',]*)(\d*(?:\/+\d*)?)/;

/**
 * Teile einer Note im Ausschnitt (Akkord und Verzierungen davor bleiben unberührt).
 * @param {string} token
 * @returns {{before: string, acc: string, letter: string, octave: string, len: string, after: string}|null}
 */
export function parseNote(token) {
  // in "…" und !…! steht keine Note
  const masked = token.replace(/"[^"]*"|![^!]*!|\+[^+]*\+/g, (m) => ' '.repeat(m.length));
  const m = NOTE.exec(masked);
  if (!m) return null;
  const start = m.index;
  const end = start + m[0].length;
  return { before: token.slice(0, start), acc: m[1] || '', letter: m[2], octave: m[3], len: m[4], after: token.slice(end) };
}

const join = (n) => n.before + n.acc + n.letter + n.octave + n.len + n.after;

/** Ton -> Stufe (C4 = 0, D4 = 1 …) und zurück. */
export function noteStep(letter, octave = '') {
  const lower = letter === letter.toLowerCase();
  let step = LETTERS.indexOf(letter.toUpperCase()) + (lower ? 7 : 0);
  for (const ch of octave) step += ch === "'" ? 7 : -7;
  return step;
}
/** Stufe -> Ton in ABC-Schreibweise. */
export function stepNote(step) {
  const oct = Math.floor(step / 7);
  const letter = LETTERS[((step % 7) + 7) % 7];
  if (oct >= 1) return { letter: letter.toLowerCase(), octave: "'".repeat(oct - 1) };
  return { letter, octave: ','.repeat(-oct) };
}

/** Längenangabe („“, „3“, „/2“, „3/2“, „//“) als Vielfaches der Grundlänge L. */
export function lenValue(len) {
  if (!len) return 1;
  const m = /^(\d*)(\/*)(\d*)$/.exec(len);
  if (!m) return 1;
  const num = m[1] ? Number(m[1]) : 1;
  if (!m[2]) return num;
  const den = m[3] ? Number(m[3]) : 2 ** m[2].length;
  return num / den;
}
/** Vielfaches der Grundlänge -> Längenangabe. */
export function lenText(value) {
  if (value === 1) return '';
  if (Number.isInteger(value)) return String(value);
  for (const den of [2, 4, 8, 16]) {
    const num = value * den;
    if (Math.abs(num - Math.round(num)) < 1e-9) return `${Math.round(num) === 1 ? '' : Math.round(num)}/${den}`;
  }
  return String(value);
}

/** Grundlänge L aus dem ABC-Kopf (ohne Angabe: 1/8). */
export function unitLength(abc) {
  const m = /^L:\s*(\d+)\s*\/\s*(\d+)/m.exec(abc);
  return m ? Number(m[1]) / Number(m[2]) : 1 / 8;
}

const isPow2 = (x) => x > 0 && Math.abs(Math.log2(x) - Math.round(Math.log2(x))) < 1e-9;

/**
 * Beschreibung einer Note für die Anzeige („Fis – Viertelnote“, „H – punktierte halbe Note“, „Achtelpause“).
 * @param {string} token
 * @param {number} unit  Grundlänge L (z. B. 1/8)
 * @returns {string}
 */
export function describeNote(token, unit) {
  const n = parseNote(token);
  if (!n) return '';
  const dur = lenValue(n.len) * unit;
  const dotted = !isPow2(dur) && isPow2(dur / 1.5);
  const base = dotted ? dur / 1.5 : dur;
  const rest = /[zx]/.test(n.letter);
  // „halbe Note“, „Viertelpause“ – ausgeschrieben, damit kein Komma wie eine ABC-Oktave aussieht (Wörter: src/i18n)
  const kind = rest ? 'rest' : 'note';
  const len = { 1: 'whole', 0.5: 'half', 0.25: 'quarter', 0.125: 'eighth', 0.0625: 'sixteenth' }[base];
  const name = len ? t(`note.${len}.${kind}`) : t(`note.other.${kind}`, { dur });
  const lengthText = dotted ? t('note.dotted', { name }) : name;
  if (rest) return lengthText.charAt(0).toUpperCase() + lengthText.slice(1);
  const accidental = { '^': 'sharp', _: 'flat', '^^': 'doubleSharp', __: 'doubleFlat', '=': 'natural' }[n.acc];
  const what = (n.letter.toUpperCase() === 'B' ? t('note.B') : n.letter.toUpperCase()) + (accidental ? t(`note.${accidental}`) : '');
  return `${what} – ${lengthText}`;
}

/**
 * Eine Note ändern.
 * @param {string} token  die Note, wie sie im Text steht
 * @param {string} op  'up' | 'down' | 'len:<Dauer, z. B. 0.25>' | 'dot' | 'sharp' | 'flat' | 'natural' | 'rest'
 * @param {number} unit  Grundlänge L
 * @returns {string}  neuer Text (unverändert, wenn nichts passt)
 */
export function editNote(token, op, unit = 1 / 8) {
  const n = parseNote(token);
  if (!n) return token;
  const rest = /[zx]/.test(n.letter);
  if (op === 'up' || op === 'down') {
    if (rest) return token;
    Object.assign(n, stepNote(noteStep(n.letter, n.octave) + (op === 'up' ? 1 : -1)));
  } else if (op.startsWith('len:')) {
    n.len = lenText(Number(op.slice(4)) / unit);
  } else if (op === 'dot') {
    const dur = lenValue(n.len) * unit;
    const dotted = !isPow2(dur) && isPow2(dur / 1.5);
    n.len = lenText((dotted ? dur / 1.5 : dur * 1.5) / unit);
  } else if (op === 'sharp' || op === 'flat' || op === 'natural') {
    if (rest) return token;
    const acc = { sharp: '^', flat: '_', natural: '=' }[op];
    n.acc = n.acc === acc ? '' : acc;
  } else if (op === 'rest') {
    if (rest) Object.assign(n, { letter: 'B', octave: '' });
    else Object.assign(n, { letter: 'z', octave: '', acc: '' });
  } else return token;
  return join(n);
}

// Akkord über der Note: "G", nicht Anmerkungen wie "^Text"
const CHORD = /"(?![\^_<>@])([^"]*)"/;

/**
 * Akkord über einer Note (oder null).
 * @param {string} token
 * @returns {string|null}
 */
export function noteChord(token) {
  const n = parseNote(token);
  const m = n && CHORD.exec(n.before);
  return m ? m[1] : null;
}

/**
 * Akkord über einer Note setzen (null: entfernen). Verzierungen und Anmerkungen bleiben.
 * @param {string} token
 * @param {string|null} chord
 * @returns {string}
 */
export function setNoteChord(token, chord) {
  const n = parseNote(token);
  if (!n) return token;
  const before = n.before.replace(CHORD, '');
  const space = /^\s*/.exec(before)[0]; // Leerzeichen davor bleiben vor dem Akkord
  n.before = space + (chord ? `"${chord}"` : '') + before.slice(space.length);
  return join(n);
}

/**
 * Neue Note gleicher Höhe und Länge (ohne Akkord und Verzierungen), zum Einfügen hinter einer Note.
 * @param {string} token
 * @returns {string}
 */
export function copyNote(token) {
  const n = parseNote(token);
  return n ? n.acc + n.letter + n.octave + n.len : 'B';
}
