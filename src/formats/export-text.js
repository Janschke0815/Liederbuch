// Lied exportieren: transponierter ChordPro-Text und "Akkorde über dem Text" (z. B. für
// Nachrichten oder Foren). Reine Funktionen, kein DOM.

import { t } from '../i18n/index.js';
import { fitsColumn, parseChordPro, tabChordText, tabChordTokens } from '../core/chordpro.js';
import { transposeChord, shouldUseFlats, parseChord } from '../core/chords.js';
import { harpLabel } from '../core/harp.js';
import { completeAbc } from '../core/abc.js';

const DEFAULT_LABELS = { verse: t('editor.strophe'), chorus: t('editor.refrain'), bridge: t('shortcuts.bridge'), tab: 'Tab', grid: t('formats.export-text.grid') };

function firstChordName(song) {
  for (const b of song.blocks)
    for (const l of b.lines)
      if (l.type === 'lyrics') for (const s of l.segments) if (s.chord && !s.annotation && parseChord(s.chord)) return s.chord;
  return null;
}

/** Funktion Akkord -> transponierter Akkord, mit derselben #/b-Wahl wie die Anzeige. */
function chordMapper(song, steps, accidentals = 'auto') {
  if (!steps && accidentals === 'auto') return (c) => c;
  const useFlats = shouldUseFlats(accidentals, song.meta.key || firstChordName(song), steps);
  return (c) => transposeChord(c, steps, useFlats);
}

/** Anfang bzw. Ende eines Abschnitts, dessen Zeilen unverändert bleiben (Tab, Grid, Noten). */
const VERBATIM_START = /^\s*\{\s*(start_of_(tab|grid|abc)|so[tga])\b/i;
const VERBATIM_END = /^\s*\{\s*(end_of_\w+|eo[tga])\s*\}/i;
const ABC_START = /^\s*\{\s*(start_of_abc|soa)\b/i;

/**
 * ChordPro-Text mit transponierten Akkorden und angepasster {key:}. Tabs und Noten bleiben, wie sie
 * sind – nur Akkordzeilen über Tabs bzw. im Grid werden mit transponiert (Spalten bleiben). Noten
 * ohne eigene Tonart (K:) bekommen die ursprüngliche ausdrücklich dazu – sonst läsen sie sich nach der
 * geänderten {key:} in der falschen Tonart.
 */
export function transposeChordPro(text, steps = 0, accidentals = 'auto') {
  const song = parseChordPro(text);
  const map = chordMapper(song, steps, accidentals);
  const out = [];
  let verbatim = null; // { abc, lines } innerhalb eines unveränderten Abschnitts
  const changes = steps || accidentals !== 'auto';
  const tabLine = (l) => {
    const tv = changes && tabChordTokens(l);
    return tv ? tabChordText(tv, map, true) : l;
  };
  for (const line of String(text).split('\n')) {
    if (verbatim) {
      if (!VERBATIM_END.test(line)) {
        verbatim.lines.push(line);
        continue;
      }
      const body = verbatim.abc
        ? (steps ? completeAbc(verbatim.lines.join('\n'), song.meta).split('\n') : verbatim.lines)
        : verbatim.lines.map(tabLine);
      out.push(...body, line);
      verbatim = null;
      continue;
    }
    if (VERBATIM_START.test(line)) {
      verbatim = { abc: ABC_START.test(line), lines: [] };
      out.push(line);
      continue;
    }
    const key = /^(\s*\{\s*key\s*:\s*)([^}]*?)(\s*\}\s*)$/i.exec(line);
    if (key) out.push(key[1] + map(key[2]) + key[3]);
    else if (/^\s*\{/.test(line)) out.push(line);
    else out.push(line.replace(/\[([^\]*][^\]]*)\]/g, (m, c) => (parseChord(c) ? `[${map(c)}]` : m)));
  }
  if (verbatim) out.push(...verbatim.lines); // Abschnitt ohne Ende: unverändert lassen
  return out.join('\n');
}

/**
 * Liedzeile mit Akkorden und Mundharmonika-Tabs in getrennten Reihen über dem Text
 * (Akkorde oben, Tabs direkt über dem Text) – so, wie es der Import wieder einliest.
 */
function lyricsToSplitText(line, map) {
  let text = '';
  const rows = { chords: '', harp: '' };
  for (const s of line.segments) {
    if (s.chord) {
      const key = s.harp ? 'harp' : 'chords';
      const name = s.harp ? harpLabel(s.chord) : s.annotation ? s.chord : map(s.chord);
      if (rows[key].length > text.length) text = text.padEnd(rows[key].length);
      rows[key] = rows[key].padEnd(text.length) + name + ' ';
    }
    text += s.text;
  }
  return [rows.chords, rows.harp, text].filter((r) => r.trim()).map((r) => r.replace(/\s+$/, ''));
}

/**
 * Zeile ohne Text mit Akkorden und Harp-Tabs (z. B. ein Intro) in zwei Reihen: Akkorde oben, Tabs darunter,
 * was an derselben Stelle steht ([G][4]) untereinander; Taktstriche u. Ä. in der Tab-Reihe.
 */
function marksToSplitText(line, map) {
  const rows = { chords: '', harp: '' };
  const width = () => Math.max(rows.chords.length, rows.harp.length);
  let column = [];
  const flush = () => {
    if (!column.length) return;
    const at = width() && width() + 1;
    for (const key of ['chords', 'harp']) {
      const names = column.filter((s) => (key === 'harp') === Boolean(s.harp))
        .map((s) => (s.harp ? harpLabel(s.chord) : s.annotation ? s.chord : map(s.chord)));
      if (names.length) rows[key] = rows[key].padEnd(at) + names.join(' ');
    }
    column = [];
  };
  line.segments.forEach((s, i) => {
    if (s.chord && !fitsColumn(column, s)) flush(); // [4][-4]: zwei Stellen
    if (s.chord) column.push(s);
    if (s.chord && !s.text && line.segments[i + 1]?.chord) return; // gleiche Stelle
    flush();
    if (s.text.trim()) rows.harp = rows.harp.padEnd(width() + 1) + s.text.trim();
  });
  flush();
  return [rows.chords, rows.harp].filter((r) => r.trim()).map((r) => r.replace(/\s+$/, ''));
}

/** Eine Liedzeile als zwei Zeilen: Akkorde (an der richtigen Spalte) über dem Text. */
function lyricsToText(line, map, harpLayout = 'inline') {
  const hasHarp = line.segments.some((s) => s.harp);
  const hasChord = line.segments.some((s) => s.chord && !s.harp);
  if (harpLayout === 'split' && hasHarp && hasChord) return line.chordsOnly ? marksToSplitText(line, map) : lyricsToSplitText(line, map);
  let text = '';
  let chords = '';
  for (const s of line.segments) {
    if (s.chord) {
      const name = s.harp ? harpLabel(s.chord) : s.annotation ? s.chord : map(s.chord);
      // Akkord an die aktuelle Textspalte; überlappt er den vorigen, Text auffüllen
      if (chords.length > text.length) text = text.padEnd(chords.length, line.chordsOnly ? ' ' : ' ');
      chords = chords.padEnd(text.length) + name + ' ';
      if (line.chordsOnly) text = text.padEnd(chords.length);
    }
    if (!line.chordsOnly) text += s.text;
    else if (s.text.trim()) {
      chords = chords.padEnd(text.length) + s.text.trim() + ' ';
      text = text.padEnd(chords.length);
    }
  }
  const out = [];
  if (chords.trim()) out.push(chords.replace(/\s+$/, ''));
  if (!line.chordsOnly && text.trim()) out.push(text.replace(/\s+$/, ''));
  return out;
}

/**
 * Ganzes Lied als "Akkorde über dem Text" (für Monospace-Schrift gedacht).
 * opts.harpLayout: 'split' = Mundharmonika-Tabs in eigener Zeile unter den Akkorden.
 */
export function chordproToText(text, steps = 0, accidentals = 'auto', { harpLayout = 'inline' } = {}) {
  const song = parseChordPro(text);
  const map = chordMapper(song, steps, accidentals);
  const out = [];
  const m = song.meta;
  if (m.title) out.push(m.title);
  if (m.artist?.length) out.push(m.artist.join(', '));
  const info = [];
  if (m.key) info.push(t('content.keyInfo', { key: map(m.key) }));
  if (m.capo && Number(m.capo) > 0) info.push(t('capo-help.capoCapo', { capo: m.capo }));
  if (m.time) info.push(t('song.timeChip', { time: m.time }));
  if (m.tempo) info.push(`${m.tempo} bpm`);
  if (info.length) out.push(info.join(' · '));
  for (const block of song.blocks) {
    if (block.kind === 'abc') continue; // Noten lassen sich als Text nicht zeigen
    out.push('');
    const label = block.label || DEFAULT_LABELS[block.kind];
    if (label) out.push(`[${label}]`);
    for (const l of block.lines) {
      if (l.type === 'lyrics') out.push(...lyricsToText(l, map, harpLayout));
      else if (l.type === 'comment') out.push(`(${l.text})`);
      else if (l.type === 'chorus-ref') out.push(`→ ${l.label || t('editor.refrain')}`);
      else if (l.type === 'tab') out.push(l.chords ? tabChordText(l.chords, map) : l.text);
      else if (l.type === 'empty') out.push('');
    }
  }
  // nur Leerzeilen am Anfang entfernen – führende Leerzeichen einer Akkordzeile zählen
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\s+$/, '') + '\n';
}
