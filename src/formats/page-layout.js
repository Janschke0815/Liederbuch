// Text mit Positionen (aus einem PDF oder der Texterkennung eines Fotos) -> „Akkorde über dem Text“.
// Reine Funktionen, kein DOM. Danach übernimmt der Einfügen-Dialog (paste-import.js) wie bei
// kopiertem Text.
//
// Das Wichtigste ist die Lage der Akkorde: In PDFs und Fotos ist die Schrift meist nicht
// gleichbreit, Leerzeichen sagen also nichts über die Spalte. Deshalb wird jeder Akkord über die
// x-Position auf den Buchstaben der Textzeile darunter gesetzt, über dem er steht.

import { isChordLine } from './ug-import.js';
import { isHarpRow } from './harp-import.js';

/**
 * Ein Wort mit seiner Lage auf der Seite (y wächst nach unten, Einheit egal). `edges`, wenn bekannt:
 * linker Rand jedes Buchstabens (genauer als gleichmäßig verteilt).
 * @typedef {{text: string, x0: number, x1: number, y0: number, y1: number, edges?: number[]}} PlacedWord
 */

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/**
 * Lose Wörter zu Zeilen bündeln (gleiche Höhe auf der Seite), oben nach unten, links nach rechts.
 * @param {PlacedWord[]} words
 * @returns {PlacedWord[][]}
 */
export function groupLines(words) {
  const sorted = words.filter((w) => w.text.trim()).sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const lines = [];
  for (const w of sorted) {
    const mid = (w.y0 + w.y1) / 2;
    const line = lines.find((l) => mid > l.y0 && mid < l.y1);
    if (line) {
      line.words.push(w);
      line.y0 = Math.min(line.y0, w.y0);
      line.y1 = Math.max(line.y1, w.y1);
    } else lines.push({ y0: w.y0, y1: w.y1, words: [w] });
  }
  return lines.sort((a, b) => a.y0 - b.y0).map((l) => l.words.sort((a, b) => a.x0 - b.x0));
}

/**
 * Ein Textstück mit mehreren Wörtern (PDF: „Am      G“) in Wörter teilen. Die Breite wird nach
 * `measure` verteilt (Breite eines Textes in der Schrift, Einheit egal), ohne gleichmäßig.
 * @param {PlacedWord} item
 * @param {(text: string) => number} [measure]
 * @returns {PlacedWord[]}
 */
export function splitWords(item, measure = (t) => t.length) {
  const text = item.text;
  const total = measure(text) || 1;
  const at = (i) => item.x0 + ((item.x1 - item.x0) * measure(text.slice(0, i))) / total;
  const out = [];
  for (const m of text.matchAll(/\S+/g)) {
    const edges = [...m[0]].map((_, k) => at(m.index + k));
    out.push({ ...item, text: m[0], x0: edges[0], x1: at(m.index + m[0].length), edges });
  }
  return out;
}

// Seitenzahlen und Fußzeilen
const PAGE_NUMBER = /^(?:-\s*)?(?:(?:seite|page|s\.)\s*)?\d{1,3}(?:\s*(?:von|of|\/)\s*\d{1,3})?(?:\s*-)?$/i;

/** Zeilen einer Seite ohne Seitenzahl oben oder unten. */
function dropPageNumbers(lines) {
  const text = (l) => l.map((w) => w.text).join(' ').trim();
  const out = [...lines];
  if (out.length > 1 && PAGE_NUMBER.test(text(out.at(-1)))) out.pop();
  if (out.length > 1 && PAGE_NUMBER.test(text(out[0]))) out.shift();
  return out;
}

const plain = (words) => words.map((w) => w.text).join(' ');
const isTokenLine = (words) => isChordLine(plain(words)) || isHarpRow(plain(words));

/** Breite eines Zeichens, geschätzt aus den Textzeilen (Median). */
function charWidth(lines) {
  const widths = lines
    .filter((l) => !isTokenLine(l))
    .flatMap((l) => l.filter((w) => w.text.length > 1).map((w) => (w.x1 - w.x0) / w.text.length));
  return median(widths) || median(lines.flat().map((w) => (w.x1 - w.x0) / Math.max(1, w.text.length))) || 1;
}

/**
 * Textzeile setzen: Wörter mit einem Leerzeichen (große Lücken werden breiter, z. B. „Oh   oh“).
 * @returns {{text: string, cols: {word: PlacedWord, col: number}[]}}
 */
function setTextLine(words, cw) {
  let text = '';
  const cols = [];
  words.forEach((w, i) => {
    if (i) {
      const gap = (w.x0 - words[i - 1].x1) / cw;
      text += ' '.repeat(gap > 2.5 ? Math.round(gap) : 1);
    }
    cols.push({ word: w, col: text.length });
    text += w.text;
  });
  return { text, cols };
}

/** Welcher Buchstabe eines Worts liegt bei x? (Ein Akkord beginnt meist genau am Buchstaben.) */
function charIndex(word, x, cw) {
  const len = word.text.length;
  if (word.edges?.length === len) {
    let i = 0;
    while (i + 1 < len && word.edges[i + 1] <= x + cw * 0.3) i++;
    return i;
  }
  return Math.min(len - 1, Math.max(0, Math.floor(((x - word.x0) / (word.x1 - word.x0)) * len + 0.25)));
}

/** Spalte in einer gesetzten Textzeile, über der die x-Position liegt (auch links davor: negativ). */
function columnAt(x, set, cw) {
  const { cols } = set;
  const first = cols[0];
  if (x < first.word.x0) return first.col - Math.round((first.word.x0 - x) / cw);
  for (let i = 0; i < cols.length; i++) {
    const { word, col } = cols[i];
    const len = word.text.length;
    if (x < word.x1) return col + charIndex(word, x, cw);
    const next = cols[i + 1];
    if (!next || x < next.word.x0) {
      const c = col + len + Math.max(0, Math.round((x - word.x1) / cw));
      return next ? Math.min(c, next.col) : c;
    }
  }
  return set.text.length;
}

/** Akkord- bzw. Tab-Zeile an die gegebenen Spalten setzen (nie zwei Zeichen übereinander). */
function placeTokens(words, colOf) {
  let text = '';
  for (const w of words) {
    const col = Math.max(colOf(w), text.length ? text.length + 1 : 0);
    text += ' '.repeat(col - text.length) + w.text;
  }
  return text;
}

/**
 * Zeilen einer Seite -> Text „Akkorde über dem Text“. Akkordzeilen (und Harp-Zeilen) werden über
 * der folgenden Textzeile ausgerichtet, große Abstände werden zu Leerzeilen (Strophen).
 * @param {PlacedWord[][]} lines  von oben nach unten, Wörter von links nach rechts
 * @returns {string}
 */
export function layoutLines(lines) {
  lines = dropPageNumbers(lines.filter((l) => l.length));
  if (!lines.length) return '';
  const cw = charWidth(lines);
  const left = Math.min(...lines.map((l) => l[0].x0));
  const height = median(lines.map((l) => Math.max(...l.map((w) => w.y1 - w.y0))));
  const token = lines.map(isTokenLine);

  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (i) {
      // Abstand zur vorigen Zeile: mehr als eine Leerzeile Platz -> Leerzeile (neuer Abschnitt)
      const gap = lines[i][0].y0 - Math.max(...lines[i - 1].map((w) => w.y1));
      if (gap > height * 0.9) out.push('');
    }
    if (!token[i]) {
      // Textzeile: ggf. eingerückt, wenn Akkorde darüber links davor stehen (siehe unten)
      out.push(setTextLine(lines[i], cw).text);
      continue;
    }
    // Akkord-/Harp-Zeilen bis zur nächsten Textzeile sammeln
    let j = i;
    while (j < lines.length && token[j]) j++;
    const block = lines.slice(i, j);
    const lyric = j < lines.length ? lines[j] : null;
    const close = lyric && lyric[0].y0 - Math.max(...block.at(-1).map((w) => w.y1)) < height * 0.9;
    if (lyric && close) {
      const set = setTextLine(lyric, cw);
      const colsOf = block.map((l) => l.map((w) => columnAt(w.x0, set, cw)));
      const indent = Math.max(0, -Math.min(0, ...colsOf.flat()));
      block.forEach((l, k) => out.push(placeTokens(l, (w) => colsOf[k][l.indexOf(w)] + indent)));
      out.push(' '.repeat(indent) + set.text);
      i = j;
    } else {
      // allein stehend (Intro, Zwischenspiel): Abstände nach der Zeichenbreite
      for (const l of block) out.push(placeTokens(l, (w) => Math.round((w.x0 - left) / cw)));
      i = j - 1;
    }
  }
  // nur leere Zeilen am Rand weg – die Einrückung einer Akkordzeile ganz oben muss bleiben
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^(?:[ \t]*\n)+/, '').trimEnd();
}

/**
 * Mehrere Seiten -> ein Text (Seiten durch eine Leerzeile getrennt).
 * @param {PlacedWord[][][]} pages  je Seite die Zeilen
 * @returns {string}
 */
export function layoutPages(pages) {
  return pages
    .map(layoutLines)
    .filter(Boolean)
    .join('\n\n');
}
