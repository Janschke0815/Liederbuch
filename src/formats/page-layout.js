// Text mit Positionen (aus einem PDF oder der Texterkennung eines Fotos) -> „Akkorde über dem Text“.
// Reine Funktionen, kein DOM. Danach übernimmt der Einfügen-Dialog (paste-import.js) wie bei
// kopiertem Text.
//
// Das Wichtigste ist die Lage der Akkorde: In PDFs und Fotos ist die Schrift meist nicht
// gleichbreit, Leerzeichen sagen also nichts über die Spalte. Deshalb wird jeder Akkord über die
// x-Position auf den Buchstaben der Textzeile darunter gesetzt, über dem er steht.

import { isChord } from '../core/chords.js';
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

// Typische Lesefehler der Texterkennung bei Akkorden: „C“ als „(“, „[0“ oder „O“, „G“ als „6“, „am“ klein
const OCR_FIRST = { 0: 'C', O: 'C', o: 'C', '(': 'C', '[': 'C', '{': 'C', '<': 'C', 6: 'G', 8: 'B' };

/** Ein Wort, das fast ein Akkord ist, zum Akkord machen – sonst null. */
function repairChord(text) {
  if (isChord(text)) return null;
  const t = text.replace(/^[\[({|'"`]+(?=[^\s])/, (m) => (m.length === text.length ? m : '')).replace(/[\])}|'"`.,:;]+$/, '');
  const tries = [t, (OCR_FIRST[t[0]] || t[0]?.toUpperCase() || '') + t.slice(1), OCR_FIRST[text[0]] ? OCR_FIRST[text[0]] + text.slice(1).replace(/^[0Oo]/, '') : ''];
  return tries.find((c) => c && isChord(c)) || null;
}

/**
 * Akkordzeilen mit einzelnen Lesefehlern richten: Ist mindestens die Hälfte der Wörter einer Zeile ein
 * Akkord und lässt sich der Rest zu Akkorden lesen, wird er ersetzt (sonst bleibt die Zeile, wie sie ist).
 * @param {PlacedWord[]} words
 * @returns {PlacedWord[]}
 */
export function repairChordLine(words) {
  const chords = words.filter((w) => isChord(w.text)).length;
  if (!chords || chords * 2 < words.length || chords === words.length) return words;
  const fixed = words.map((w) => {
    const c = repairChord(w.text);
    return c ? { ...w, text: c, edges: undefined } : w;
  });
  return isChordLine(plain(fixed)) ? fixed : words;
}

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
    // nächstgelegener Buchstabenanfang (Texterkennung misst die Tinte, nicht genau den Anfang)
    let best = 0;
    word.edges.forEach((e, i) => {
      if (Math.abs(e - x) < Math.abs(word.edges[best] - x)) best = i;
    });
    return best;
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
      // knapp vor einem Wort: gehört zum Wort (Akkorde stehen am Silbenanfang)
      if (next && next.word.x0 - x < cw * 0.6) return next.col;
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

const lineHeight = (lines) => median(lines.map((l) => Math.max(...l.map((w) => w.y1 - w.y0))));
const yTop = (l) => Math.min(...l.map((w) => w.y0));
const yBottom = (l) => Math.max(...l.map((w) => w.y1));

/**
 * Senkrechte Lücke zwischen zwei Spalten suchen (Liedblatt oder Liederbuch zweispaltig): eine
 * x-Stelle im mittleren Teil der Seite, die kaum eine Zeile kreuzt, mit Textzeilen links und rechts
 * davon, die nebeneinander (auf gleicher Höhe) stehen. Ein einspaltiges Lied hat keine solche Stelle –
 * seine Textzeilen laufen über die Mitte.
 * @param {PlacedWord[][]} lines
 * @param {number} cw  Breite eines Zeichens
 * @returns {{x: number, top: number, end: number}|null}  x der Lücke; ab `top` stehen beide Spalten
 *   nebeneinander, bei `end` endet die längere
 */
export function findGutter(lines, cw) {
  if (lines.length < 4) return null;
  const x0 = Math.min(...lines.flat().map((w) => w.x0));
  const x1 = Math.max(...lines.flat().map((w) => w.x1));
  const width = x1 - x0;
  if (width < cw * 20) return null;
  const pad = cw * 0.4;
  const crosses = (l, x) => l.some((w) => w.x0 - pad < x && x < w.x1 + pad);
  // erlaubt: Überschrift oder Fußzeile über die ganze Breite
  const maxCross = Math.max(1, Math.floor(lines.length * 0.12));
  let best = null;
  let run = null;
  const flush = () => {
    if (run && (!best || run.to - run.from > best.to - best.from)) best = run;
    run = null;
  };
  for (let x = x0 + width * 0.25; x <= x0 + width * 0.75; x += cw / 2) {
    if (lines.filter((l) => crosses(l, x)).length <= maxCross) {
      if (run) run.to = x;
      else run = { from: x, to: x };
    } else flush();
  }
  flush();
  if (!best) return null;
  const gx = (best.from + best.to) / 2;
  // Textzeilen (keine Akkordzeilen) auf beiden Seiten, und die Spalten stehen nebeneinander
  const columnRows = lines.filter((l) => !crosses(l, gx));
  const side = (pick) => columnRows.map((l) => l.filter(pick)).filter((l) => l.length);
  const leftAll = side((w) => w.x1 <= gx);
  const rightAll = side((w) => w.x0 >= gx);
  // auf beiden Seiten richtiger Text, nicht nur Akkorde
  if (leftAll.filter((l) => !isTokenLine(l)).length < 2 || rightAll.filter((l) => !isTokenLine(l)).length < 2) return null;
  const top = Math.max(yTop(leftAll[0]), yTop(rightAll[0]));
  const bottom = Math.min(yBottom(leftAll.at(-1)), yBottom(rightAll.at(-1)));
  const span = Math.min(yBottom(leftAll.at(-1)) - yTop(leftAll[0]), yBottom(rightAll.at(-1)) - yTop(rightAll[0]));
  const end = Math.max(yBottom(leftAll.at(-1)), yBottom(rightAll.at(-1)));
  return bottom - top > span * 0.4 ? { x: gx, top, end } : null;
}

/**
 * Zweispaltige Seite in Lesereihenfolge: was über den beiden Spalten steht (Titel, Interpret) und
 * darunter (Fußzeile) bleibt, wie es ist; dazwischen erst die linke Spalte von oben nach unten, dann
 * die rechte. Eine Zeile über die ganze Breite mitten auf der Seite (z. B. nächstes Lied) trennt ab.
 * @param {PlacedWord[][]} lines
 * @param {number} cw
 * @returns {PlacedWord[][][]}  Abschnitte in Lesereihenfolge, je mit ihren Zeilen
 */
export function splitColumns(lines, cw) {
  const gutter = findGutter(lines, cw);
  if (!gutter) return [lines];
  const { x: gx, top, end } = gutter;
  const head = lines.filter((l) => yBottom(l) <= top);
  const foot = lines.filter((l) => yTop(l) >= end);
  lines = lines.filter((l) => !head.includes(l) && !foot.includes(l));
  const pad = cw * 0.4;
  const parts = head.length ? [head] : [];
  let wide = []; // Zeilen über die ganze Breite (Titel und Interpret, Fußzeile) zusammenhalten
  let left = [];
  let right = [];
  const flush = () => {
    for (const part of [wide, left, right]) if (part.length) parts.push(part);
    wide = [];
    left = [];
    right = [];
  };
  for (const l of lines) {
    if (l.some((w) => w.x0 - pad < gx && gx < w.x1 + pad)) {
      if (left.length || right.length) flush();
      wide.push(l);
      continue;
    }
    if (wide.length) {
      parts.push(wide);
      wide = [];
    }
    const a = l.filter((w) => w.x1 <= gx);
    const b = l.filter((w) => w.x0 >= gx);
    if (a.length) left.push(a);
    if (b.length) right.push(b);
  }
  flush();
  if (foot.length) parts.push(foot);
  return parts;
}

/**
 * Zeilen einer Seite -> Text „Akkorde über dem Text“. Akkordzeilen (und Harp-Zeilen) werden über
 * der folgenden Textzeile ausgerichtet, große Abstände werden zu Leerzeilen (Strophen).
 * Zweispaltige Seiten werden Spalte für Spalte gelesen (siehe splitColumns).
 * @param {PlacedWord[][]} lines  von oben nach unten, Wörter von links nach rechts
 * @returns {string}
 */
export function layoutLines(lines) {
  lines = dropPageNumbers(lines.filter((l) => l.length)).map(repairChordLine);
  if (!lines.length) return '';
  const cw = charWidth(lines);
  const height = lineHeight(lines);
  return splitColumns(lines, cw)
    .map((part) => layoutBlock(part, cw, height))
    .filter(Boolean)
    .join('\n\n');
}

/** Zeilen einer Spalte (oder einer einspaltigen Seite) setzen. */
function layoutBlock(lines, cw, height) {
  const left = Math.min(...lines.map((l) => l[0].x0));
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
