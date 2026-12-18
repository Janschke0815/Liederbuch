// Akkorde per Antippen setzen: eine Stelle im sichtbaren Liedtext (Zeile + Spalte) wird in den
// ChordPro-Text übersetzt. Reine Funktionen, kein DOM (getestet in tests/chord-place.test.js).
//
// Zeile = Nummer der Textzeile (ab 0, wie line.src aus dem Parser), Spalte = Zeichen im sichtbaren
// Text dieser Zeile, also ohne [Akkorde]. Spalte 3 in „Oh my [C]darling“ ist das „m“; ein Akkord
// „an Spalte 6“ steht vor dem „d“ von „darling“.

import { parseChordPro } from './chordpro.js';
import { isHarpTab, harpTabText, harpTag } from './harp.js';

const BRACKET = /\[([^\]]*)\]/g;

/**
 * Sichtbarer Text einer Zeile und wo jedes sichtbare Zeichen im Rohtext steht.
 * @param {string} raw  Zeile mit [Akkorden]
 * @returns {{text: string, toRaw: number[]}}  toRaw[i] = Index im Rohtext; toRaw[text.length] = Zeilenende
 */
export function visibleColumns(raw) {
  let text = '';
  const toRaw = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '[') {
      const end = raw.indexOf(']', i);
      if (end > i) {
        i = end;
        continue;
      }
    }
    text += raw[i];
    toRaw.push(i);
  }
  toRaw.push(raw.length);
  return { text, toRaw };
}

/** Rohtext-Bereich zwischen sichtbarem Zeichen col−1 und col – dort stehen die Klammern „an Spalte col“. */
function slot(raw, col) {
  const { text, toRaw } = visibleColumns(raw);
  const c = Math.max(0, Math.min(col, text.length));
  return { from: c === 0 ? 0 : toRaw[c - 1] + 1, to: toRaw[c] };
}

const isGuitarChord = (inner) => inner.trim() && !inner.trim().startsWith('*') && !isHarpTab(inner.trim());

/** Gitarren-Akkord-Klammer im Bereich (keine Anmerkung [*…], kein Mundharmonika-Tab). */
function chordBracket(raw, from, to) {
  BRACKET.lastIndex = from;
  let m;
  while ((m = BRACKET.exec(raw)) && m.index < to) {
    if (isGuitarChord(m[1])) return { start: m.index, end: m.index + m[0].length, chord: m[1].trim() };
  }
  return null;
}

const splitLines = (text) => String(text).replace(/\r\n?/g, '\n').split('\n');

/**
 * Akkord an einer Stelle (oder null).
 * @param {string} text  ganzer ChordPro-Text
 * @param {number} line  Zeilennummer (ab 0)
 * @param {number} col   Spalte im sichtbaren Text
 */
export function chordAt(text, line, col) {
  const raw = splitLines(text)[line];
  if (raw === undefined) return null;
  const { from, to } = slot(raw, col);
  return chordBracket(raw, from, to)?.chord ?? null;
}

/**
 * Akkord an eine Stelle setzen; ein vorhandener Akkord dort wird ersetzt. Vor einem Mundharmonika-Tab
 * an derselben Stelle eingefügt ([C][4]Text).
 * @returns {string} neuer Text
 */
export function setChordAt(text, line, col, chord) {
  const lines = splitLines(text);
  const raw = lines[line];
  if (raw === undefined) return text;
  const { from, to } = slot(raw, col);
  const old = chordBracket(raw, from, to);
  const tag = `[${chord.trim()}]`;
  lines[line] = old ? raw.slice(0, old.start) + tag + raw.slice(old.end) : raw.slice(0, from) + tag + raw.slice(from);
  return lines.join('\n');
}

/** Akkord an einer Stelle entfernen (sonst unverändert). */
export function removeChordAt(text, line, col) {
  const lines = splitLines(text);
  const raw = lines[line];
  if (raw === undefined) return text;
  const { from, to } = slot(raw, col);
  const old = chordBracket(raw, from, to);
  if (!old) return text;
  lines[line] = raw.slice(0, old.start) + raw.slice(old.end);
  return lines.join('\n');
}

/** Mundharmonika-Tab-Klammer im Bereich. */
function harpBracket(raw, from, to) {
  BRACKET.lastIndex = from;
  let m;
  while ((m = BRACKET.exec(raw)) && m.index < to) {
    const harp = harpTabText(m[1]);
    if (harp !== null) return { start: m.index, end: m.index + m[0].length, harp };
  }
  return null;
}

/**
 * Mundharmonika-Tab an einer Stelle (oder null), z. B. „-4“.
 * @param {string} text  ganzer ChordPro-Text
 * @param {number} line  Zeilennummer (ab 0)
 * @param {number} col   Spalte im sichtbaren Text
 * @returns {string|null}
 */
export function harpAt(text, line, col) {
  const raw = splitLines(text)[line];
  if (raw === undefined) return null;
  const { from, to } = slot(raw, col);
  return harpBracket(raw, from, to)?.harp ?? null;
}

/**
 * Mundharmonika-Tab an eine Stelle setzen; ein vorhandener dort wird ersetzt. Ein Akkord an derselben
 * Stelle bleibt davor ([C][4]Text).
 * @returns {string} neuer Text
 */
export function setHarpAt(text, line, col, harp) {
  const lines = splitLines(text);
  const raw = lines[line];
  if (raw === undefined) return text;
  const { from, to } = slot(raw, col);
  const old = harpBracket(raw, from, to);
  const tag = harpTag(harp); // [*-4]: Anmerkung nach ChordPro-Standard
  lines[line] = old ? raw.slice(0, old.start) + tag + raw.slice(old.end) : raw.slice(0, to) + tag + raw.slice(to);
  return lines.join('\n');
}

/** Mundharmonika-Tab an einer Stelle entfernen (sonst unverändert). */
export function removeHarpAt(text, line, col) {
  const lines = splitLines(text);
  const raw = lines[line];
  if (raw === undefined) return text;
  const { from, to } = slot(raw, col);
  const old = harpBracket(raw, from, to);
  if (!old) return text;
  lines[line] = raw.slice(0, old.start) + raw.slice(old.end);
  return lines.join('\n');
}

/**
 * Alle Mundharmonika-Tabs des Liedes, jeder einmal, in der Reihenfolge ihres ersten Vorkommens.
 * @returns {string[]}
 */
export function songHarps(text) {
  const seen = new Set();
  for (const b of parseChordPro(text).blocks) {
    for (const l of b.lines) {
      if (l.type !== 'lyrics') continue;
      for (const s of l.segments) if (s.harp) seen.add(s.chord);
    }
  }
  return [...seen];
}

/** Sichtbare Spalten, an denen ein Gitarren-Akkord steht. */
function chordColumns(raw) {
  const cols = [];
  let visible = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '[') {
      const end = raw.indexOf(']', i);
      if (end > i) {
        if (isGuitarChord(raw.slice(i + 1, end))) cols.push(visible);
        i = end;
        continue;
      }
    }
    visible++;
  }
  return cols;
}

const SEPARATOR = /[\s-]/; // Wortgrenze bzw. Silbengrenze bei „Gas-o-line“
// Zeile ohne Liedtext (z. B. Intro „[G][4] [-4] | [C][5]“): sichtbar nur Leerzeichen, Taktstriche, „x2“ …
const FILLER_ONLY = /^[\s|/%.:\-()x×\d*]*$/i;

/**
 * Steht in der Zeile nur Akkorde bzw. Harp-Tabs, kein Liedtext (z. B. ein Intro)?
 * @param {string} text  ganzer ChordPro-Text
 * @param {number} line  Zeilennummer (ab 0)
 * @returns {boolean}
 */
export function marksOnly(text, line) {
  const raw = splitLines(text)[line];
  return raw !== undefined && /\[[^\]]+\]/.test(raw) && FILLER_ONLY.test(visibleColumns(raw).text);
}

/**
 * Stellen einer Zeile, an denen Akkorde oder Harp-Tabs stehen (sichtbare Spalten, aufsteigend, jede einmal) –
 * in Zeilen ohne Text die „Stellen“ eines Intros.
 * @param {string} text  ganzer ChordPro-Text
 * @param {number} line  Zeilennummer (ab 0)
 * @returns {number[]}
 */
export function markColumns(text, line) {
  const raw = splitLines(text)[line] ?? '';
  const cols = new Set();
  let visible = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '[') {
      const end = raw.indexOf(']', i);
      if (end > i) {
        if (raw.slice(i + 1, end).trim()) cols.add(visible);
        i = end;
        continue;
      }
    }
    visible++;
  }
  return [...cols].sort((a, b) => a - b);
}

/**
 * Zeile ohne Text vorn bzw. hinten um ein Leerzeichen verlängern – Platz für eine neue Stelle.
 * @param {string} text  ganzer ChordPro-Text
 * @param {number} line  Zeilennummer (ab 0)
 * @param {'start'|'end'} where
 * @returns {string}
 */
export function padLine(text, line, where) {
  const lines = splitLines(text);
  if (lines[line] === undefined) return text;
  lines[line] = where === 'start' ? ` ${lines[line]}` : `${lines[line]} `;
  return lines.join('\n');
}

/**
 * Getippte Spalte am Anfang des Wortes bzw. der Silbe einrasten: Ein Tipp irgendwo auf „sweet“ setzt den
 * Akkord vor das „s“; bei „Gas-o-line“ vor die getippte Silbe. Steht im Wort vor der getippten Stelle
 * schon ein Akkord (z. B. „A[G]mazing“), rastet die Spalte dort ein – so wird er ausgewählt statt
 * daneben ein zweiter gesetzt. Ein Tipp auf ein Leerzeichen springt zum nächsten Wort.
 * @returns {number} Spalte
 */
export function snapColumn(text, line, col) {
  const raw = splitLines(text)[line];
  if (raw === undefined) return col;
  const vis = visibleColumns(raw).text;
  let c = Math.max(0, Math.min(col, vis.length));
  if (c === vis.length) return c;
  // Zeile ohne Text (Intro): genau die getippte Stelle – sonst spränge jeder Tipp auf ein Leerzeichen ans Ende
  if (/\[[^\]]+\]/.test(raw) && FILLER_ONLY.test(vis)) return c;
  if (SEPARATOR.test(vis[c])) {
    while (c < vis.length && SEPARATOR.test(vis[c])) c++; // zum nächsten Wort bzw. zur nächsten Silbe
    return c;
  }
  let start = c;
  while (start > 0 && !SEPARATOR.test(vis[start - 1])) start--;
  const inWord = chordColumns(raw).filter((x) => x >= start && x <= c);
  return inWord.length ? inWord.at(-1) : start;
}

/**
 * Alle Gitarren-Akkorde des Liedes, jeder einmal, in der Reihenfolge ihres ersten Vorkommens.
 * @returns {string[]}
 */
export function songChords(text) {
  const seen = new Set();
  for (const b of parseChordPro(text).blocks) {
    for (const l of b.lines) {
      if (l.type !== 'lyrics') continue;
      for (const s of l.segments) if (s.chord && !s.annotation && !s.harp) seen.add(s.chord);
    }
  }
  return [...seen];
}

// ---------- Verschieben und Text ändern (Akkord-Modus) ----------

/**
 * Akkord bzw. Harp-Tab an einer Stelle an eine andere verschieben. Steht am Ziel schon einer derselben Art,
 * wird er ersetzt – mit swap tauschen die beiden die Plätze (◀ ▶: nichts geht verloren).
 * @param {string} text  ganzer ChordPro-Text
 * @param {number} line  Zeile der Klammer
 * @param {number} col   Spalte der Klammer im sichtbaren Text
 * @param {'chord'|'harp'} kind
 * @param {number} toLine  Zielzeile
 * @param {number} toCol   Zielspalte
 * @param {{swap?: boolean}} [opts]
 * @returns {string} neuer Text (unverändert, wenn dort nichts steht)
 */
export function moveMarkAt(text, line, col, kind, toLine, toCol, { swap = false } = {}) {
  const harp = kind === 'harp';
  const at = harp ? harpAt : chordAt;
  const set = harp ? setHarpAt : setChordAt;
  const name = at(text, line, col);
  if (!name || (line === toLine && col === toCol)) return text;
  const other = swap ? at(text, toLine, toCol) : null;
  const without = harp ? removeHarpAt(text, line, col) : removeChordAt(text, line, col);
  const moved = set(without, toLine, toCol, name);
  return other ? set(moved, line, col, other) : moved;
}

/**
 * Welche Zeichen von a in b erhalten bleiben: Index in a -> Index in b (oder -1). Gleicher Anfang und gleiches
 * Ende zählen zuerst (der Anfang nur bis zu einer Wortgrenze – sonst hielte „Oh my d|arling“ -> „Oh my d|ear
 * darling“ das „d“ für dasselbe), dazwischen die längste gemeinsame Folge.
 */
function keptChars(a, b) {
  let end = 0;
  while (end < a.length && end < b.length && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  let start = 0;
  const max = Math.min(a.length, b.length) - end;
  while (start < max && a[start] === b[start]) start++;
  if (start < a.length - end || start < b.length - end) while (start > 0 && /\S/.test(a[start - 1])) start--; // zurück zur Wortgrenze
  const map = new Array(a.length).fill(-1);
  for (let i = 0; i < start; i++) map[i] = i;
  for (let k = 1; k <= end; k++) map[a.length - k] = b.length - k;
  const mid = lcsMap(a.slice(start, a.length - end), b.slice(start, b.length - end));
  mid.forEach((j, i) => { if (j >= 0) map[start + i] = start + j; });
  return map;
}

/** Längste gemeinsame Folge zweier Texte: Index in a -> Index in b (oder -1). */
function lcsMap(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const map = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) map[i++] = j++;
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return map;
}

/**
 * Text einer Zeile ändern, Akkorde und Harp-Tabs bleiben an ihren Buchstaben: Aus „Oh my [C]darling“ wird
 * mit „Oh my dear darling“ „Oh my dear [C]darling“. Wird das Wort unter einer Klammer ersetzt, steht sie am
 * Anfang des neuen Textes („[C]darling“ -> „[C]honey“).
 * @param {string} text     ganzer ChordPro-Text
 * @param {number} line     Zeilennummer (ab 0)
 * @param {string} newText  neuer sichtbarer Text der Zeile (ohne Klammern)
 * @returns {string}
 */
export function replaceLineText(text, line, newText) {
  const lines = splitLines(text);
  const raw = lines[line];
  if (raw === undefined) return text;
  const tags = []; // { col, tag } in der Reihenfolge im Rohtext
  let vis = '';
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '[') {
      const end = raw.indexOf(']', i);
      if (end > i) {
        tags.push({ col: vis.length, tag: raw.slice(i, end + 1) });
        i = end;
        continue;
      }
    }
    vis += raw[i];
  }
  const now = String(newText).replace(/[\r\n]+/g, ' ');
  const target = columnMapper(vis, now);
  let out = '';
  let at = 0;
  for (const t of tags) {
    const pos = Math.max(at, target(t.col));
    out += now.slice(at, pos) + t.tag;
    at = pos;
  }
  lines[line] = out + now.slice(at);
  return lines.join('\n');
}

/** Abbildung Spalte im alten Text -> Spalte im neuen (siehe replaceLineText). */
function columnMapper(before, after) {
  const map = keptChars(before, after);
  return (c) => {
    if (c >= before.length) return after.length;
    if (map[c] >= 0) return map[c];
    for (let k = c - 1; k >= 0; k--) if (map[k] >= 0) return map[k] + 1; // Anfang des geänderten Stücks
    return 0;
  };
}

/**
 * Wo steht eine Spalte nach einer Textänderung? Gleiche Regel wie bei den Klammern in replaceLineText.
 * @param {string} before  alter sichtbarer Text
 * @param {string} after   neuer sichtbarer Text
 * @param {number} col
 * @returns {number}
 */
export function mapColumn(before, after, col) {
  return columnMapper(before, after)(col);
}

/**
 * Neue Zeile einfügen.
 * @param {string} text
 * @param {number} line     an dieser Stelle (die bisherige Zeile rückt nach unten)
 * @param {string} content  Inhalt (ChordPro)
 */
export function insertLine(text, line, content) {
  const lines = splitLines(text);
  lines.splice(Math.max(0, Math.min(line, lines.length)), 0, String(content).replace(/[\r\n]+/g, ' '));
  return lines.join('\n');
}

/** Eine Zeile löschen. */
export function deleteLine(text, line) {
  const lines = splitLines(text);
  if (line < 0 || line >= lines.length) return text;
  lines.splice(line, 1);
  return lines.join('\n');
}
