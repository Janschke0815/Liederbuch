// Akkorde schneller setzen: Vorschläge aus der Tonart des Liedes und Akkorde einer Strophe auf eine andere
// übertragen. Reine Logik, kein DOM (Oberfläche: ui/chord-tap.js, ui/chord-strip.js).

import { parseChordPro } from './chordpro.js';
import { parseChord, shouldUseFlats, transposeNote } from './chords.js';
import { chordAt, setChordAt, songChords, visibleColumns } from './chord-place.js';
import { writtenKey } from './song-key.js';
import { syllableStarts } from '../formats/merge-versions.js';

/** Grundtöne für die Akkord-Tasten (mit ♯ bzw. ♭, wie Gitarristen sie meist schreiben). */
export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Akkordarten für die Akkord-Tasten ('' = Dur). */
export const QUALITIES = ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9', 'dim', '6'];

const isMinor = (q) => /^m(?!aj)/.test(q || '');

/**
 * Leitereigene Akkorde einer Tonart, die häufigsten zuerst: Dur I IV V vi ii iii (dazu V7),
 * Moll i iv v VI III VII.
 * @param {string} key  z. B. „G“, „Am“, „Bb“
 * @returns {string[]}  [] bei unbekannter Tonart
 */
export function keyChords(key) {
  const k = parseChord(String(key || '').trim());
  if (!k) return [];
  const minor = isMinor(k.quality);
  const flats = shouldUseFlats('auto', key, 0);
  const at = (steps, q) => transposeNote(k.root, steps, flats) + q;
  return minor
    ? [at(0, 'm'), at(5, 'm'), at(7, 'm'), at(8, ''), at(3, ''), at(10, ''), at(7, '7')]
    : [at(0, ''), at(5, ''), at(7, ''), at(9, 'm'), at(2, 'm'), at(4, 'm'), at(7, '7')];
}

/** Häufige Gitarrenakkorde, wenn das Lied weder Akkorde noch Tonart hat. */
const COMMON = ['G', 'C', 'D', 'Em', 'Am', 'E', 'A', 'Dm', 'F'];

/**
 * Akkorde zum schnellen Setzen: die des Liedes (in ihrer Reihenfolge), danach Vorschläge aus der Tonart
 * ({key:} oder erster Akkord), die noch fehlen – ohne Tonart gängige Griffe.
 * @param {string} text  ChordPro-Text
 * @returns {{used: string[], suggested: string[]}}
 */
export function suggestChords(text) {
  const used = songChords(text);
  const key = writtenKey(parseChordPro(text));
  const pool = key ? keyChords(key) : used.length ? [] : COMMON;
  const have = new Set(used);
  return { used, suggested: pool.filter((c) => !have.has(c)) };
}

/**
 * Stelle in einer Zeile als Silben-Nummer (Strophen passen Silbe für Silbe zur Melodie, nicht Wort für Wort).
 * -1 = vor der ersten Silbe, Infinity = hinter dem Text.
 */
function anchor(text, col) {
  const starts = syllableStarts(text);
  if (!starts.length || col < starts[0]) return -1;
  if (col >= text.trimEnd().length) return Infinity;
  let best = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= col) best = i;
  return best;
}

/** Spalte zur Silben-Nummer in einer anderen Zeile (weniger Silben: die letzte). */
function columnOf(text, syllable) {
  const starts = syllableStarts(text);
  if (syllable === -1 || !starts.length) return 0;
  if (syllable === Infinity) return text.trimEnd().length;
  return starts[Math.min(syllable, starts.length - 1)];
}

/** Liedtext-Zeilen eines Abschnitts (Zeilennummern), ohne Zeilen ohne Text. */
const lyricLines = (block) => block.lines.filter((l) => l.type === 'lyrics' && !l.chordsOnly && l.src !== undefined).map((l) => l.src);

/** Abschnitt, zu dem eine Zeile gehört (Index in song.blocks), sonst -1. */
export function blockOfLine(text, line) {
  return parseChordPro(text).blocks.findIndex((b) => b.lines.some((l) => l.src === line));
}

/** Hat der Abschnitt Gitarren-Akkorde? */
const hasChords = (block) => block.lines.some((l) => l.type === 'lyrics' && l.segments.some((s) => s.chord && !s.annotation && !s.harp));

/**
 * Vorlage für „Akkorde wie …“: der letzte Abschnitt derselben Art vor diesem, der Akkorde hat (Strophe
 * nimmt Strophe, Refrain nimmt Refrain) – nur, wenn dieser Abschnitt selbst noch keine hat.
 * @param {string} text
 * @param {number} line  eine Zeile des Abschnitts, der Akkorde bekommen soll
 * @returns {{from: number, label: string|null, kind: string|null} | null}  from: Index in song.blocks
 */
export function chordSource(text, line) {
  const { blocks } = parseChordPro(text);
  const to = blocks.findIndex((b) => b.lines.some((l) => l.src === line));
  if (to < 0 || hasChords(blocks[to]) || !lyricLines(blocks[to]).length) return null;
  for (let i = to - 1; i >= 0; i--) {
    if (blocks[i].kind === blocks[to].kind && hasChords(blocks[i]) && lyricLines(blocks[i]).length) {
      return { from: i, label: blocks[i].label || null, kind: blocks[i].kind };
    }
  }
  return null;
}

/**
 * Akkorde eines Abschnitts auf einen anderen übertragen: Zeile für Zeile, jeder Akkord an dieselbe Silbe
 * (gleiche Nummer in der Zeile – so passen Strophen zur Melodie). Vorhandene Akkorde bleiben; hat die
 * Zielzeile weniger Silben, landet der Rest an der letzten.
 * @param {string} text
 * @param {number} from  Index des Abschnitts mit Akkorden (song.blocks)
 * @param {number} to    Index des Abschnitts, der sie bekommt
 * @returns {{text: string, count: number}}  neuer Text und Zahl der gesetzten Akkorde
 */
export function copyBlockChords(text, from, to) {
  const { blocks } = parseChordPro(text);
  if (!blocks[from] || !blocks[to]) return { text, count: 0 };
  const src = lyricLines(blocks[from]);
  const dst = lyricLines(blocks[to]);
  const raw = String(text).replace(/\r\n?/g, '\n').split('\n');
  let out = text;
  let count = 0;
  for (let k = 0; k < Math.min(src.length, dst.length); k++) {
    const source = raw[src[k]];
    const sourceText = visibleColumns(source).text;
    const targetText = visibleColumns(raw[dst[k]]).text;
    // Akkorde der Vorlage mit ihrer Spalte
    for (const m of source.matchAll(/\[([^\]]*)\]/g)) {
      const name = m[1].trim();
      if (!parseChord(name)) continue; // Anmerkungen, Harp-Tabs
      const col = visibleColumns(source.slice(0, m.index)).text.length;
      const target = columnOf(targetText, anchor(sourceText, col));
      if (chordAt(out, dst[k], target)) continue; // dort steht schon einer
      out = setChordAt(out, dst[k], target, name);
      count++;
    }
  }
  return { text: out, count };
}
