// Text mit Positionen (aus einem PDF oder der Texterkennung eines Fotos) -> „Akkorde über dem Text“.
// Reine Funktionen, kein DOM. Danach übernimmt der Einfügen-Dialog (paste-import.js) wie bei
// kopiertem Text.
//
// Das Wichtigste ist die Lage der Akkorde: In PDFs und Fotos ist die Schrift meist nicht
// gleichbreit, Leerzeichen sagen also nichts über die Spalte. Deshalb wird jeder Akkord über die
// x-Position auf den Buchstaben der Textzeile darunter gesetzt, über dem er steht.

import { isChord } from '../core/chords.js';
import { isChordLine, isTabLine } from './ug-import.js';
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

/**
 * Kaputte Leerzeichen in PDFs richten: Manche PDFs (oft aus Word/Pages am Mac) haben Schriften ohne
 * Zuordnung zu Unicode, dann kommt das Leerzeichen als „!“, „%“, „$“ o. ä. an („Well!I!don’t“).
 * Erkennung je Schrift: kaum echte Leerzeichen, aber ein Satzzeichen auffällig oft zwischen Wörtern.
 * @param {{text: string, font?: string}[]} items  Textstücke (werden geändert)
 * @returns {typeof items}
 */
export function fixSpaceGlyphs(items) {
  const byFont = new Map();
  for (const it of items) byFont.set(it.font, (byFont.get(it.font) || '') + it.text + '\n');
  for (const [font, text] of byFont) {
    if (text.length < 8) continue;
    const counts = {};
    for (const ch of text.match(/[!"#$%&()*]/g) || []) counts[ch] = (counts[ch] || 0) + 1;
    const [ch, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [];
    const spaces = text.split(' ').length - 1;
    if (!ch || n < text.length * 0.05 || spaces > n * 0.2) continue;
    // direkt nach einem Wort und nirgends ein echtes Leerzeichen – so steht ein echtes „!“ kaum je
    const afterWord = text.split(ch).filter((part, i, all) => i && /[\p{L}\p{N}]$/u.test(all[i - 1])).length;
    if (afterWord < 2) continue;
    for (const it of items) if (it.font === font) it.text = it.text.split(ch).join(' ');
  }
  return items;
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
const OCR_FIRST = { 0: 'C', O: 'C', o: 'C', '(': 'C', '[': 'C', '{': 'C', '<': 'C', '¢': 'C', 6: 'G', 8: 'B' };

/** Zusammengelesene Akkorde („FCF“ aus „F  C  F“) in Akkorde zerlegen – sonst null. */
function splitChords(text) {
  const out = [];
  for (let i = 0; i < text.length; ) {
    let j = text.length;
    while (j > i && !isChord(text.slice(i, j))) j--;
    if (j === i) return null;
    out.push([i, text.slice(i, j)]);
    i = j;
  }
  return out.length > 1 ? out : null;
}

/** Wort in seine Akkorde teilen, Lage aus den Buchstabenkanten (sonst gleichmäßig verteilt). */
function splitChordWord(w) {
  const parts = splitChords(w.text);
  if (!parts) return null;
  const at = (i) => (w.edges?.length === w.text.length ? w.edges[i] : w.x0 + ((w.x1 - w.x0) * i) / w.text.length);
  return parts.map(([i, text], k) => ({ ...w, text, x0: at(i), x1: k + 1 < parts.length ? at(parts[k + 1][0]) : w.x1, edges: undefined }));
}

/** Ein Wort, das fast ein Akkord ist, zum Akkord machen – sonst null. */
function repairChord(text) {
  if (isChord(text)) return null;
  const t = text.replace(/^[\[({|'"`]+(?=[^\s])/, (m) => (m.length === text.length ? m : '')).replace(/[\])}|'"`.,:;]+$/, '');
  const tries = [t, (OCR_FIRST[t[0]] || t[0]?.toUpperCase() || '') + t.slice(1), OCR_FIRST[text[0]] ? OCR_FIRST[text[0]] + text.slice(1).replace(/^[0Oo]/, '') : '',
    t.replace(/^(\w)\1/i, '$1').replace(/^[a-h]/, (c) => c.toUpperCase()), // „Cc“ -> C
    t.replace(/rn/, 'm')]; // „Arn“ -> Am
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
  // allein stehendes Wort (z. B. „Cc“) nur, wenn kurz
  const alone = words.length === 1 && words[0].text.length <= 3;
  if ((!alone && chords * 2 < words.length) || !chords && !alone || chords === words.length) return words;
  const fixed = words.flatMap((w) => {
    const c = repairChord(w.text);
    if (c) return [{ ...w, text: c, edges: undefined }];
    return (!isChord(w.text) && splitChordWord(w)) || [w];
  });
  return isChordLine(plain(fixed)) ? fixed : words;
}

/**
 * Textzeile mit typischem Lesefehler richten: „I“ wird oft als „|“ gelesen („And | know“, „|'m“).
 * @param {PlacedWord[]} words
 * @returns {PlacedWord[]}
 */
export function repairTextLine(words) {
  if (isTokenLine(words) || words.filter((w) => /\p{L}{2}/u.test(w.text)).length < 2) return words;
  return words.map((w) => (/^\|(?:['’]\p{L}{1,2})?$/u.test(w.text) ? { ...w, text: 'I' + w.text.slice(1) } : w));
}

/**
 * Zeichenmüll der Texterkennung, z. B. aus Notenlinien („£3  :  =  ===“, „©  —“): Zeilen, die
 * überwiegend aus Zeichen ohne Buchstaben oder Ziffern bestehen (Tabulaturen bleiben).
 * @param {PlacedWord[]} words
 * @returns {boolean}
 */
export function isNoiseLine(words) {
  const text = plain(words);
  if (isTokenLine(words) || isTabLine(text)) return false;
  const solid = text.replace(/\s/g, '');
  const good = (solid.match(/[\p{L}\p{N}]/gu) || []).length;
  return good < solid.length * 0.5;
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
  lines = dropPageNumbers(lines.filter((l) => l.length && !isNoiseLine(l))).map(repairChordLine);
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
  // nach dem Teilen in Spalten nochmals: vorher konnte eine Zeile beide Spalten mischen
  lines = lines.map(repairChordLine).map(repairTextLine);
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

// ---------- Notenblätter ----------
//
// Notensystem mit Akkorden darüber und Silbentext darunter („Al - most hea - ven“), oft mehrere
// Strophen untereinander. Die Texterkennung liest einzelne Akkordbuchstaben über den Notenlinien
// kaum; deshalb sucht die Bildseite (scan-import.js) die Systeme (findStaves), liest den Streifen
// darüber einzeln (chordBand) und gibt beides an layoutSheet.

/**
 * Ein Notensystem: y der obersten und untersten Linie, Linienabstand, linker Rand.
 * @typedef {{top: number, bottom: number, s: number, left: number}} Staff
 */

/**
 * Notensysteme (5 Linien mit gleichem Abstand) aus dem Anteil dunkler Punkte je Bildzeile finden.
 * @param {number[]} dark  je Bildzeile der Anteil dunkler Punkte (0…1)
 * @param {number[]} [lines]  je Bildzeile der Anteil langer waagerechter Striche (omr.js lineDarkness):
 *   wenn angegeben, zählen nur Systeme, deren Linien wirklich Striche sind (nicht eng gesetzter Text)
 * @returns {{top: number, bottom: number, s: number}[]}
 */
export function findStaves(dark, lines) {
  const lineYs = [];
  for (let y = 0; y < dark.length; y++) {
    if (dark[y] <= 0.18) continue;
    let e = y;
    while (e + 1 < dark.length && dark[e + 1] > 0.18) e++;
    if (e - y < 8) lineYs.push((y + e) / 2); // dicker: Balken o. ä.
    y = e;
  }
  const staves = [];
  for (let i = 0; i + 4 < lineYs.length; i++) {
    const gaps = [1, 2, 3, 4].map((k) => lineYs[i + k] - lineYs[i + k - 1]);
    const s = gaps.reduce((a, b) => a + b) / 4;
    const solid = (y) => !lines || Math.max(...[-2, -1, 0, 1, 2].map((d) => lines[Math.round(y) + d] || 0)) > 0.08;
    if (s > 4 && gaps.every((g) => Math.abs(g - s) < s * 0.3) && [0, 1, 2, 3, 4].every((k) => solid(lineYs[i + k]))) {
      staves.push({ top: lineYs[i], bottom: lineYs[i + 4], s });
      i += 4;
    }
  }
  return staves;
}

/**
 * Bildstreifen über einem System, in dem die Akkorde stehen.
 * @param {{top: number, s: number}} staff
 * @returns {{y0: number, y1: number}}
 */
export function chordBand(staff) {
  return { y0: Math.max(0, Math.round(staff.top - staff.s * 3.2)), y1: Math.round(staff.top - staff.s * 0.4) };
}

/**
 * Gelesene Wörter aus Akkordstreifen (mehrere Lesungen desselben Streifens) zu einer Akkordzeile:
 * nur Akkorde, nicht der Notenschlüssel am Anfang, doppelt Gelesenes nur einmal.
 * @param {(PlacedWord & {conf?: number})[]} words
 * @param {Staff} staff
 * @returns {PlacedWord[]}
 */
export function bandChords(words, staff) {
  const found = [];
  for (const w of words) {
    // klein geschriebene „a“, „e“ sind hier meist Notenköpfe
    const raw = w.text.replace(/[-.,;:)|]+$/, '');
    const text = /^[A-H]/.test(raw) && (isChord(raw) ? raw : repairChord(raw));
    if (!text || (w.conf ?? 100) < 60 || w.x0 < staff.left + staff.s * 3.5) continue;
    const same = found.find((f) => f.x0 < w.x1 && w.x0 < f.x1);
    if (same && (same.conf ?? 100) >= (w.conf ?? 100)) continue;
    if (same) found.splice(found.indexOf(same), 1);
    found.push({ ...w, text: text.length === 2 && text[1] === 'M' ? text[0] + 'm' : text, edges: undefined });
  }
  return found.sort((a, b) => a.x0 - b.x0);
}

/**
 * Silben einer Textzeile zu Wörtern verbinden („Al - most“, „Vir- gin - ia,__“ -> „Almost“, „Virginia,“).
 * Die Lage der Buchstaben bleibt erhalten (für die Akkorde darüber).
 * @param {PlacedWord[]} words
 * @returns {PlacedWord[]}
 */
export function joinSyllables(words) {
  const letters = (w) => {
    const text = w.text;
    const at = (i) => (w.edges?.length === text.length ? w.edges[i] : w.x0 + ((w.x1 - w.x0) * i) / text.length);
    return [...text].map((ch, i) => ({ ch, x: at(i) })).filter(({ ch }) => !/[-–—_]/.test(ch));
  };
  const out = [];
  let cur = null;
  let glue = false; // nächste Silbe anhängen
  for (const w of words) {
    const hyphenBefore = /^[-–—]/.test(w.text);
    const hyphenAfter = /[-–—]_*$/.test(w.text);
    const chars = letters(w);
    if (!chars.length) {
      if (/[-–—]/.test(w.text)) glue = true; // „-“ allein
      continue; // „__“ (Haltebogen) allein
    }
    if (cur && (glue || hyphenBefore)) {
      cur.chars.push(...chars);
      cur.x1 = w.x1;
    } else {
      if (cur) out.push(cur);
      cur = { ...w, chars };
    }
    glue = hyphenAfter;
  }
  if (cur) out.push(cur);
  return out.map(({ chars, ...w }) => ({ ...w, text: chars.map((c) => c.ch).join(''), x0: chars[0].x, edges: chars.map((c) => c.x) }));
}

/**
 * Notenblatt-Seite setzen: je System die Akkordzeile über jede Textzeile darunter. Mehrere Textzeilen
 * unter den Systemen sind Strophen: erst alle Systeme mit der ersten Zeile, dann mit der zweiten usw.
 * Zeilen, die im Streifen oder System liegen (Notenlinien), fallen weg.
 * @param {PlacedWord[][]} lines  erkannte Zeilen der Seite
 * @param {{staff: Staff, chords: PlacedWord[]}[]} systems  von oben nach unten
 * @returns {string}
 */
export function layoutSheet(lines, systems) {
  const mid = (l) => median(l.map((w) => (w.y0 + w.y1) / 2)); // nicht vom Kasten eines Ausreißers verschoben
  lines = lines.filter((l) => l.length && !isNoiseLine(l)).map(repairTextLine);
  const zones = systems.map(({ staff }) => ({ y0: chordBand(staff).y0, y1: staff.bottom + staff.s * 1.2 }));
  const inZone = (l) => zones.some((z) => mid(l) > z.y0 && mid(l) < z.y1);
  const free = lines.filter((l) => !inZone(l));
  const cw = charWidth(free);
  const height = lineHeight(free);
  const head = free.filter((l) => mid(l) < zones[0].y0);
  const parts = [layoutLines(head)];

  // Textzeilen je System: dicht untereinander direkt unter dem System; der Rest ist freier Text
  const groups = systems.map(({ staff, chords }, i) => {
    const end = i + 1 < zones.length ? zones[i + 1].y0 : Infinity;
    const below = free.filter((l) => mid(l) > zones[i].y1 - staff.s && mid(l) < end);
    let n = 0;
    while (n < below.length && (!n || below[n][0].y0 - Math.max(...below[n - 1].map((w) => w.y1)) < height * 1.2)) n++;
    return { chords, verses: below.slice(0, n), rest: below.slice(n) };
  });

  const set = (chords, lyric) => {
    const words = joinSyllables(lyric);
    const label = words.length > 1 && /^(?:\d+\.|\p{L}+:)$/u.test(words[0].text) ? words.shift().text : '';
    const out = label && !/^\d/.test(label) ? [label] : [];
    if (!words.length) return out;
    const text = setTextLine(words, cw);
    const cols = chords.map((w) => columnAt(w.x0, text, cw));
    const indent = Math.max(0, -Math.min(0, ...cols));
    if (chords.length) out.push(placeTokens(chords, (w) => cols[chords.indexOf(w)] + indent));
    out.push(' '.repeat(indent) + text.text);
    return out;
  };

  // aufeinanderfolgende Systeme mit gleich vielen Textzeilen gehören zusammen (Strophen)
  for (let i = 0; i < groups.length; ) {
    const n = groups[i].verses.length;
    let j = i + 1;
    const labelled = (g) => /^(?:\d+\.|\p{L}+:)/u.test(g.verses[0]?.[0]?.text || ''); // „3.“, „Refrain:“
    while (j < groups.length && groups[j].verses.length === n && !groups[j - 1].rest.length && !labelled(groups[j])) j++;
    for (let k = 0; k < Math.max(1, n); k++) {
      const block = groups.slice(i, j).flatMap((g) => (g.verses[k] ? set(g.chords, g.verses[k]) : g.chords.length && !n ? [placeTokens(g.chords, (w) => Math.round((w.x0 - g.chords[0].x0) / cw))] : []));
      parts.push(block.join('\n'));
    }
    const rest = groups[j - 1].rest;
    if (rest.length) parts.push(layoutLines(rest));
    i = j;
  }
  return parts.filter((p) => p.trim()).join('\n\n');
}

/**
 * Kopfzeile „Titel – Interpret“ (so in Liederbüchern und Ausdrucken üblich) in zwei Zeilen teilen.
 * Der Einfügen-Dialog liest zwei kurze Zeilen oben als Titel und Interpret; eine Zeile mit Strich
 * würde er als „Interpret – Titel“ lesen (so bei kopiertem Text aus dem Netz).
 * @param {string} text
 * @returns {string}
 */
export function splitTitleLine(text) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.trim());
  const line = lines[i]?.trim() || '';
  const m = line.length <= 80 && !isTokenLine([{ text: line }]) && /^(.+?)(?:\s*[–—]\s*|\s+-\s+)(.+)$/.exec(line);
  if (!m) return text;
  lines.splice(i, 1, m[1].trim(), m[2].trim().replace(/\s+[-–—]\s+/g, ', ')); // „… – TAB“
  return lines.join('\n');
}

/**
 * Mehrere Seiten -> ein Text (Seiten durch eine Leerzeile getrennt).
 * @param {(PlacedWord[][] | {lines: PlacedWord[][], systems: {staff: Staff, chords: PlacedWord[]}[]})[]} pages
 *   je Seite die Zeilen; bei Notenblättern mit den Notensystemen (siehe layoutSheet)
 * @returns {string}
 */
export function layoutPages(pages) {
  return pages
    .map((p) => (Array.isArray(p) ? layoutLines(p) : p.systems.length ? layoutSheet(p.lines, p.systems) : layoutLines(p.lines)))
    .filter(Boolean)
    .join('\n\n')
    .replace(/­/g, ''); // weiche Trennstriche
}
