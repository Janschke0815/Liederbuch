// Capo-Hilfe: In welchem Bund liegt das Lied mit möglichst einfachen Griffen?

import { transposeChord } from './chords.js';
import { isEasyChord } from './chord-shapes.js';
import { getMeta, setMeta } from './meta-edit.js';

/**
 * Capo-Lagen vorschlagen, in denen das Lied gleich klingt, aber mit möglichst einfachen Griffen.
 * @param {string[]} sounding  klingende Akkorde (ohne Capo gespielt)
 * @param {{maxCapo?: number}} [opts]
 * @returns {{capo: number, chords: string[], easy: number, total: number}[]}  bester Vorschlag zuerst
 */
export function capoOptions(sounding, { maxCapo = 7 } = {}) {
  const unique = [...new Set(sounding)];
  const out = [];
  for (let capo = 0; capo <= maxCapo; capo++) {
    const chords = unique.map((c) => transposeChord(c, -capo, preferFlats(c, capo)));
    const easy = chords.filter(isEasyChord).length;
    out.push({ capo, chords, easy, total: unique.length });
  }
  // mehr einfache Griffe zuerst, bei Gleichstand niedrigerer Bund
  return out.sort((a, b) => b.easy - a.easy || a.capo - b.capo);
}

/**
 * Neuer Capo, wenn das ganze Lied um `shift` Halbtöne wandern soll, die Griffe aber bleiben
 * (z. B. für eine andere Mundharmonika). Notfalls eine Oktave tiefer oder höher.
 * @param {number} capo  bisheriger Capo (0 = ohne)
 * @param {number} shift  Halbtöne, um die das Lied wandert
 * @param {number} [maxCapo]  höchster sinnvoller Bund
 * @returns {number | null}  null: kein sinnvoller Bund
 */
export function moveCapo(capo, shift, maxCapo = 9) {
  for (const d of [shift, shift - 12, shift + 12]) {
    const n = capo + d;
    if (n >= 0 && n <= maxCapo) return n;
  }
  return null;
}

/**
 * Ursprünglicher Capo des Liedes – vor dem ersten Verschieben durch Capo- oder Harp-Hilfe
 * ({meta: capo_original 2}; 0 = ohne Capo).
 * @param {string} text  ChordPro-Text
 * @returns {number | null}  null: Capo wurde nie verschoben
 */
export function originalCapo(text) {
  const v = getMeta(text, 'capo_original');
  return v === '' ? null : Number(v) || 0;
}

/**
 * Capo im Text verschieben und dabei den ursprünglichen Capo merken, damit die Angabe nicht verloren geht.
 * Ist man wieder beim Original, verschwindet die Merk-Zeile.
 * @param {string} text  ChordPro-Text
 * @param {number} capo  neuer Capo (0 = ohne)
 * @returns {string}
 */
export function moveCapoInText(text, capo) {
  const now = Number(getMeta(text, 'capo')) || 0;
  const orig = originalCapo(text) ?? now;
  let out = setMeta(text, 'capo', capo ? String(capo) : '');
  out = setMeta(out, 'capo_original', capo === orig ? '' : String(orig));
  return out;
}

// Griffe wie Bb/Eb lesen sich für Gitarristen besser als A#/D#
function preferFlats(chord, capo) {
  const shifted = transposeChord(chord, -capo, false);
  return /^(A#|D#|G#)/.test(shifted);
}
