// Tonart eines Liedes für Liste und Suche („Tonart G“ findet alle Lieder in G – praktisch, um zur
// Mundharmonika passende Lieder zu finden). Reine Funktionen, kein DOM.

import { parseChord, noteIndex, transposeNote, shouldUseFlats } from './chords.js';

const isMinor = (quality) => /^(m(?!aj)|mi|min|-)/.test(quality || '');

/**
 * Geschriebene Tonart: {key:} oder ersatzweise der erste Akkord (Grundton, „m“ bei Moll).
 * @param {{meta: object, blocks: object[]}} song  Ergebnis von parseChordPro
 * @returns {string}  z. B. „G“, „Am“; '' wenn unbekannt
 */
export function writtenKey(song) {
  const own = String(song.meta.key || '').trim();
  if (own) return own;
  for (const b of song.blocks) {
    for (const l of b.lines) {
      if (l.type !== 'lyrics') continue;
      for (const s of l.segments) {
        if (!s.chord || s.annotation || s.harp) continue;
        const c = parseChord(s.chord);
        if (c) return c.root + (isMinor(c.quality) ? 'm' : '');
      }
    }
  }
  return '';
}

/**
 * Tonart nach der gespeicherten Transposition.
 * @param {string} key  z. B. „G“
 * @param {number} [steps]
 * @returns {string}
 */
export function playedKey(key, steps = 0) {
  const c = parseChord(String(key || '').trim());
  if (!c) return String(key || '');
  if (!steps) return c.root + (isMinor(c.quality) ? 'm' : '');
  return transposeNote(c.root, steps, shouldUseFlats('auto', key, steps)) + (isMinor(c.quality) ? 'm' : '');
}

/**
 * Gleiche Tonart? Enharmonisch gleich zählt (F# = Gb), Dur und Moll werden unterschieden.
 * @param {string} a
 * @param {string} b
 */
export function sameKey(a, b) {
  const x = parseChord(String(a || '').trim());
  const y = parseChord(String(b || '').trim());
  if (!x || !y) return false;
  return noteIndex(x.root) === noteIndex(y.root) && isMinor(x.quality) === isMinor(y.quality);
}

/**
 * Tonart-Angabe aus einer Suche herauslösen: „Tonart G“, „tonart: Am“ oder „key:D“.
 * @param {string} query
 * @returns {{key: string, rest: string}}  key: '' wenn keine Angabe; rest: übrige Suchwörter
 */
export function splitKeyQuery(query) {
  const m = /(?:^|\s)(?:tonart|key)\s*:?\s*([a-h](?:#|b|is|es|s|♯|♭)?m?)(?=\s|$)/i.exec(String(query || ''));
  if (!m) return { key: '', rest: String(query || '') };
  // deutsche Schreibweise: Fis, Ges, Es, As (H wie im Rest der App)
  let key = m[1].replace('♯', '#').replace('♭', 'b')
    .replace(/^([eas])s/i, '$1b').replace(/^([a-h])is/i, '$1#').replace(/^([a-h])es/i, '$1b');
  key = key[0].toUpperCase() + key.slice(1);
  const rest = (query.slice(0, m.index) + ' ' + query.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  return { key, rest };
}
