// Ablauf eines Liedes ({meta: order S1 R S2 R B R}): die Abschnitte stehen nur einmal im Text,
// Vorschau und Spielmodus zeigen sie in dieser Reihenfolge (Wiederholungen ausgeschrieben).
// Reine Funktionen, kein DOM.
//
// Kürzel: S1, S2 … (auch V1, Strophe1) = 1., 2. Strophe; R / R2 (auch C, Refrain, Chorus) = Refrain;
// B (Bridge) = Bridge; sonst der Name eines Abschnitts ohne Leerzeichen, z. B. „Intro“ oder „Solo“.

import { splitRepeat } from './repeat.js';

const KINDS = [
  { kind: 'verse', re: /^(?:s|v|strophe|verse)(\d*)$/ },
  { kind: 'chorus', re: /^(?:r|c|ref|refrain|chorus)(\d*)$/ },
  { kind: 'bridge', re: /^(?:b|bridge)(\d*)$/ },
];

const squash = (t) => String(t || '').toLowerCase().replace(/[\s.:]+/g, '');

/**
 * Kürzel des Ablaufs („S1 R S2 R“, auch mit Kommas).
 * @param {string} text
 * @returns {string[]}
 */
export function orderTokens(text) {
  return String(text || '').split(/[\s,;]+/).filter(Boolean);
}

/**
 * Abschnitt zu einem Kürzel.
 * @param {object[]} blocks  song.blocks
 * @param {string} token
 * @returns {object | null}
 */
export function findBlock(blocks, token) {
  const t = squash(token);
  // Name eines Abschnitts geht vor (z. B. „Refrain2“ als eigener Name)
  const byLabel = blocks.find((b) => b.label && squash(splitRepeat(b.label).text) === t);
  if (byLabel) return byLabel;
  for (const { kind, re } of KINDS) {
    const m = re.exec(t);
    if (!m) continue;
    const ofKind = blocks.filter((b) => b.kind === kind);
    if (!ofKind.length) return null;
    const n = m[1] ? Number(m[1]) : 1;
    // „R2“, wenn es nur einen Refrain gibt: der Refrain (Refrains sind meist gleich)
    return ofKind[n - 1] || (kind === 'chorus' ? ofKind.at(-1) : null);
  }
  return null;
}

/**
 * Abschnitte im gewünschten Ablauf.
 * @param {{blocks: object[]}} song  Ergebnis von parseChordPro
 * @param {string} text  z. B. „S1 R S2 R B R“
 * @returns {{blocks: {block: object, again: boolean}[], missing: string[]} | null}
 *   null: kein Ablauf angegeben oder kein Kürzel passt (dann bleibt das Lied, wie es geschrieben ist);
 *   again: der Abschnitt kam vorher schon einmal
 */
export function arrangeSong(song, text) {
  const tokens = orderTokens(text);
  if (!tokens.length) return null;
  const seen = new Set();
  const blocks = [];
  const missing = [];
  for (const token of tokens) {
    const block = findBlock(song.blocks, token);
    if (!block) {
      missing.push(token);
      continue;
    }
    blocks.push({ block, again: seen.has(block) });
    seen.add(block);
  }
  return blocks.length ? { blocks, missing } : null;
}
