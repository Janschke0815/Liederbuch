// Song-Modell -> DOM. Wird für Vorschau und später für den Druck verwendet.
//
// Akkorde stehen über der richtigen Silbe, ohne Monospace: jedes Akkord-Segment ist ein
// inline-block aus Akkord (oben) und dem ersten Wort darunter. Der restliche Text des
// Segments läuft als normaler Text weiter, damit lange Zeilen umbrechen können.

import { t } from '../i18n/index.js';
import { transposeChord, transposeNote, shouldUseFlats, parseChord } from '../core/chords.js';
import { splitRepeat, formatRepeat } from '../core/repeat.js';
import { chordDiagram } from './chord-diagram.js';
import { chordKey } from '../core/playable.js';
import { arrangeSong, orderTokens } from '../core/song-order.js';
import { harpLabel, harpNotes } from '../core/harp.js';
import { abcChords, abcTempo, abcBodyLines, completeAbc } from '../core/abc.js';
import { fitsColumn, layoutTabChords } from '../core/chordpro.js';

const DEFAULT_LABELS = { chorus: t('editor.refrain'), bridge: t('shortcuts.bridge'), abc: t('core.abc-import.melodie') };

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function transposeKey(key, steps, useFlats) {
  const k = parseChord(key);
  if (!k || steps === 0) return key;
  return transposeNote(k.root, steps, useFlats) + k.quality;
}

/** Teilt "darling, Clementine" in ["darling, ", "Clementine"] – erstes Wort inkl. Leerzeichen. */
function splitFirstWord(text) {
  const m = /^(\s*\S*\s*)([\s\S]*)$/.exec(text);
  return [m[1], m[2]];
}

const repeatBadge = (n) => {
  const b = el('span', 'repeat', formatRepeat(n));
  b.title = t('content.playTimes', { n });
  return b;
};

/** Wiederholungsangabe am Zeilenende abtrennen. */
function takeLineRepeat(line) {
  const last = line.segments.at(-1);
  if (!last) return { line, times: null };
  const { text, times } = splitRepeat(last.text);
  if (!times) return { line, times: null };
  return { line: { ...line, segments: [...line.segments.slice(0, -1), { ...last, text }] }, times };
}

/**
 * Wiederholungsklammer: umschließt genau das, was wiederholt wird (Zeile, Zeilengruppe
 * oder Abschnitt); die Anzahl steht rechts an der Klammer.
 */
function makeRepeatScope(node, kind, times) {
  node.classList.add('repeat-scope', `repeat-scope--${kind}`);
  node.prepend(repeatBadge(times));
  return node;
}

function renderLyricsLine(original, chordName) {
  const { line, times } = takeLineRepeat(original);
  const div = renderLyricsLineBody(line, chordName);
  if (!times) return div;
  const scope = el('div');
  scope.append(div);
  return makeRepeatScope(scope, 'line', times);
}

/**
 * Mundharmonika-Tab: wird nie transponiert (mehrere Löcher als „(7 8)“). Mit map (Harp-Hilfe, Weg B)
 * stehen die Töne für die eigene Harp da; was es dort nicht gibt, als „?“.
 */
function harpSpan(raw, map) {
  const notes = map && harpNotes(raw);
  if (!notes) return el('span', 'chord harp', harpLabel(raw));
  const out = notes.map((n) => (map.has(n) ? map.get(n) || '?' : n));
  const span = el('span', 'chord harp harp-rewritten', out.length > 1 ? `(${out.join(' ')})` : out[0]);
  span.title = t('content.harpWritten', { harp: harpLabel(raw) });
  if (out.includes('?')) span.classList.add('harp-missing');
  return span;
}

/** Akkord, Anmerkung oder Mundharmonika-Tab über dem Text. */
function chordSpan(s, chordName) {
  if (s.annotation) return el('span', 'chord annotation', s.chord);
  if (s.harp) return harpSpan(s.chord, chordName.harpMap);
  return el('span', 'chord', chordName(s.chord));
}

/** Eine Reihe über dem Text (Akkorde bzw. Harp-Tabs); leer behält sie ihre Höhe, damit die Reihen fluchten. */
function markRow(cls, items, chordName) {
  const r = el('span', cls);
  if (items.length) r.append(...items.map((x) => chordSpan(x, chordName)));
  else r.append(el('span', 'chord-pad', '​'));
  return r;
}

/** Spalte einer Zeile ohne Text: Akkord- und Harp-Reihe an einer Stelle (wie über einer Silbe). */
function markColumn(items, chordName) {
  const seg = el('span', 'seg seg--marks');
  if (items.some((x) => x.harp)) seg.classList.add('seg--harp');
  const top = el('span', 'chord-top');
  top.append(markRow('chord-row', items.filter((x) => !x.harp), chordName), markRow('harp-row', items.filter((x) => x.harp), chordName));
  seg.append(top);
  return seg;
}

function renderLyricsLineBody(line, chordName) {
  const div = el('div', line.chordsOnly ? 'line line--chords' : 'line');
  if (line.src !== undefined) div.dataset.src = line.src; // Textzeile – für Akkorde per Antippen
  if (line.segments.some((s) => s.harp)) div.classList.add('line--harp');
  if (line.harpOnly) div.classList.add('line--harp-only');
  // nur Gitarren-Akkorde (z. B. „| C | G |“): verschwindet, wenn Akkorde aus sind
  if (line.chordsOnly && !line.segments.some((s) => s.harp || s.annotation)) div.classList.add('line--chords-only');
  const harpLine = line.segments.some((s) => s.harp);
  const withChordRow = harpLine && line.segments.some((s) => s.chord && !s.harp);
  // Zeile ohne Text, aber mit Akkorden und Harp-Tabs (z. B. ein Intro): wie eine Liedzeile in Spalten –
  // je Stelle Akkord- und Harp-Reihe, damit „Harp-Tabs in eigener Zeile“ auch hier zwei Zeilen ergibt
  if (line.chordsOnly && withChordRow) {
    div.classList.add('line--mixed');
    let stacked = [];
    const flush = () => {
      if (stacked.length) div.append(markColumn(stacked, chordName));
      stacked = [];
    };
    line.segments.forEach((s, i) => {
      if (s.chord && !fitsColumn(stacked, s)) flush(); // [4][-4]: zwei Stellen, auch ohne Leerzeichen
      if (s.chord) stacked.push(s);
      if (s.chord && !s.text && line.segments[i + 1]?.chord) return; // [C][4]: gleiche Stelle
      flush();
      if (s.text) div.append(el('span', 'chord-filler', s.text));
    });
    return div;
  }
  if (line.chordsOnly) {
    for (const s of line.segments) {
      if (s.chord) div.append(chordSpan(s, chordName));
      if (s.text) div.append(el('span', 'chord-filler', s.text));
    }
    return div;
  }
  const hasChords = line.segments.some((s) => s.chord);
  if (hasChords) div.classList.add('line--with-chords');
  // Zeilen mit Mundharmonika-Tabs: über jeder Silbe eine Akkord- und eine Harp-Reihe.
  // Ob die beiden nebeneinander oder untereinander stehen, entscheidet allein das CSS
  // (data-harp-layout), damit die Einstellung ohne neues Zeichnen wirkt.
  let stacked = []; // Akkord und Mundharmonika-Ton an derselben Stelle: [C][4]Text
  line.segments.forEach((s, i) => {
    if (!s.chord) {
      div.append(el('span', 'lyric', s.text));
      return;
    }
    const next = line.segments[i + 1];
    // [4][-4]Text: die erste Stelle bekommt keinen Text, steht aber in eigener Spalte
    if (harpLine && stacked.length && !fitsColumn(stacked, s)) {
      const seg = el('span', 'seg');
      if (stacked.some((x) => x.harp)) seg.classList.add('seg--harp');
      const top = el('span', 'chord-top');
      if (withChordRow) top.append(markRow('chord-row', stacked.filter((x) => !x.harp), chordName));
      top.append(markRow('harp-row', stacked.filter((x) => x.harp), chordName));
      seg.append(top, el('span', 'lyric', '​'));
      div.append(seg);
      stacked = [];
    }
    if (harpLine && !s.text && next?.chord && fitsColumn([...stacked, s], next)) {
      stacked.push(s);
      return;
    }
    const [head, tail] = splitFirstWord(s.text);
    const seg = el('span', 'seg');
    if (s.harp) seg.classList.add('seg--harp');
    let top;
    if (harpLine) {
      const here = [...stacked, s];
      stacked = [];
      top = el('span', 'chord-top');
      if (withChordRow) top.append(markRow('chord-row', here.filter((x) => !x.harp), chordName));
      top.append(markRow('harp-row', here.filter((x) => x.harp), chordName));
    } else {
      top = chordSpan(s, chordName);
    }
    seg.append(
      top,
      // Zero-width space hält die Textzeile auch bei leerem Text auf Grundlinienhöhe
      el('span', 'lyric', head || '​'),
    );
    div.append(seg);
    if (tail) div.append(el('span', 'lyric', tail));
  });
  return div;
}

/**
 * Akkordzeile über einem Tab bzw. im Grid: Akkorde in ihrer Spalte (transponiert), in Akkordfarbe.
 * Die ganze Zeile samt Zeilenumbruch verschwindet, wenn Gitarren-Akkorde aus sind.
 */
function renderTabChords(tokens, chordName) {
  const row = el('span', 'tab-chords');
  let col = 0;
  for (const tv of layoutTabChords(tokens, chordName)) {
    if (tv.pos > col) row.append(' '.repeat(tv.pos - col));
    row.append(tv.before, tv.chord ? el('span', 'chord', tv.text) : tv.text, tv.after);
    col = tv.pos + tv.before.length + tv.text.length + tv.after.length;
  }
  row.append('\n');
  return row;
}

function renderLine(line, chordName) {
  switch (line.type) {
    case 'lyrics': return renderLyricsLine(line, chordName);
    case 'comment': return el('p', `comment comment--${line.style}`, line.text);
    case 'chorus-ref': {
      const { text, times } = splitRepeat(line.label || '');
      const p = el('p', 'chorus-ref', text || DEFAULT_LABELS.chorus);
      if (times) p.append(' ', repeatBadge(times));
      return p;
    }
    case 'tab': return line.chords ? renderTabChords(line.chords, chordName) : document.createTextNode(line.text + '\n');
    case 'new-page': return el('div', 'new-page');
    case 'column-break': return el('div', 'column-break');
    default: return null;
  }
}

/**
 * Notenabschnitt: nur ein Platzhalter mit dem (vervollständigten) ABC-Text. Gezeichnet wird er
 * danach von render/abc-view.js (abcjs wird erst dann geladen).
 */
function renderAbcBlock(section, block, chordName, ctx) {
  const text = completeAbc(block.lines.map((l) => l.text).join('\n'), ctx.meta);
  const score = el('div', 'abc-score');
  score.dataset.abc = text;
  // Herkunft der Notenzeilen im Liedtext (Noten antippen, ui/abc-tap.js): gezeichnete Zeile i ab dem
  // Ende des Kopfs entspricht srcs[i - Kopflänge]
  const body = abcBodyLines(block.lines.map((l) => l.text));
  if (block.lines[0]?.src !== undefined) score.dataset.srcs = JSON.stringify(body.map((k) => block.lines[k].src));
  score.dataset.transpose = String(ctx.steps || 0);
  if (ctx.meta.tempo) score.dataset.tempo = String(abcTempo(ctx.meta)); // zum Abspielen; sonst Einstellung
  // Akkorde über den Noten so benennen wie im Liedtext (Transponieren, ♯/♭)
  score.dataset.chords = JSON.stringify(abcChords(text).map(chordName));
  section.append(score);
  return section;
}

/**
 * {chorus} ausgeschrieben: der letzte Refrain noch einmal ganz (Vorschau, Spielmodus). Name aus dem
 * Verweis, sonst der des Refrains; „2×“ am Verweis gilt vor dem des Refrains.
 */
function chorusAgain(ref, chordName, ctx) {
  const own = splitRepeat(ctx.lastChorus.label || '');
  const asked = splitRepeat(ref.label || '');
  const times = asked.times || own.times;
  const label = [asked.text || own.text, times ? formatRepeat(times) : ''].filter(Boolean).join(' ');
  const section = renderBlock({ ...ctx.lastChorus, label }, chordName, { ...ctx, expandChorus: false });
  section.classList.add('block--again');
  return section;
}

function renderBlock(block, chordName, ctx = {}) {
  const kind = block.kind || 'none';
  const section = el('section', `block block--${kind}`);
  // Abschnitt nur aus Mundharmonika-Zeilen (z. B. Solo): verschwindet ganz, wenn Tabs aus sind
  const content = block.lines.filter((l) => !['empty', 'repeat-start', 'repeat-end'].includes(l.type));
  if (content.length && content.every((l) => l.harpOnly)) section.classList.add('block--harp-only');
  // Abschnitt nur aus Akkordzeilen (z. B. Intro „| C | G |“): verschwindet, wenn Akkorde aus sind
  if (content.length && content.every((l) => l.type === 'lyrics' && l.chordsOnly && !l.segments.some((s) => s.harp || s.annotation))) {
    section.classList.add('block--chords-only');
  }
  const { text: labelText, times } = splitRepeat(block.label || '');
  const label = labelText || DEFAULT_LABELS[block.kind];
  if (label) section.append(el('div', 'block-label', label));
  if (times) makeRepeatScope(section, 'block', times);

  if (block.kind === 'abc') return renderAbcBlock(section, block, chordName, ctx);

  if (block.kind === 'tab' || block.kind === 'grid') {
    const pre = el('pre', 'tab');
    for (const l of block.lines) pre.append(renderLine(l, chordName));
    section.append(pre);
    return section;
  }

  // Absätze (durch Leerzeilen getrennt) – im Druck nie mittendrin umbrechen
  let para = null;
  let target = section; // Abschnitt oder offene Wiederholungsgruppe
  for (const line of block.lines) {
    if (line.type === 'empty') {
      para = null;
      continue;
    }
    if (line.type === 'repeat-start') {
      const group = el('div');
      makeRepeatScope(group, 'group', splitRepeat(line.label || '').times || 2);
      section.append(group);
      target = group;
      para = null;
      continue;
    }
    if (line.type === 'repeat-end') {
      target = section;
      para = null;
      continue;
    }
    if (line.type === 'chorus-ref' && ctx.expandChorus && ctx.lastChorus) {
      target.append(chorusAgain(line, chordName, ctx));
      para = null;
      continue;
    }
    if (!para) {
      para = el('div', 'para');
      target.append(para);
    }
    const node = renderLine(line, chordName);
    if (node) para.append(node);
  }
  return section;
}

/** Alle Akkordnamen des Liedes in Reihenfolge des ersten Auftretens (ohne Anmerkungen, mit denen über Tabs). */
export function usedChords(song) {
  const seen = new Set();
  for (const b of song.blocks)
    for (const l of b.lines) {
      if (l.type === 'lyrics')
        for (const s of l.segments) if (s.chord && !s.annotation && parseChord(s.chord)) seen.add(s.chord);
      if (l.type === 'tab' && l.chords) for (const tv of l.chords) if (tv.chord) seen.add(tv.text);
    }
  return [...seen];
}

function firstChord(song) {
  for (const b of song.blocks)
    for (const l of b.lines)
      if (l.type === 'lyrics')
        for (const s of l.segments) if (s.chord && !s.annotation && parseChord(s.chord)) return s.chord;
  return null;
}

/**
 * Klingende Tonart nach Transposition: {key:} oder ersatzweise der erste Akkord.
 * @returns {{key: string, guessed: boolean} | null}
 */
export function songKey(song, opts = {}) {
  const steps = opts.transpose || 0;
  let base = song.meta.key;
  if (!base) {
    const c = parseChord(firstChord(song) || '');
    if (!c) return null;
    base = c.root + (/^m(?!aj)/.test(c.quality) ? 'm' : '');
  }
  const useFlats = shouldUseFlats(opts.accidentals || 'auto', base, steps);
  const key = steps === 0 && (opts.accidentals || 'auto') === 'auto' ? base : transposeKey(base, steps, useFlats);
  return { key, guessed: !song.meta.key };
}

/**
 * Wie ein Akkord angezeigt wird (transponiert, ♯/♭) – genau wie in renderSong.
 * @param {object} song  Ergebnis von parseChordPro
 * @param {{transpose?: number, accidentals?: string}} [opts]
 * @returns {(chord: string) => string}
 */
export function chordNamer(song, opts = {}) {
  const steps = opts.transpose || 0;
  const mode = opts.accidentals || 'auto';
  if (steps === 0 && mode === 'auto') return (c) => c;
  // Ohne {key:} dient der erste Akkord als Anhaltspunkt für # oder b
  const useFlats = shouldUseFlats(mode, song.meta.key || firstChord(song), steps);
  return (c) => transposeChord(c, steps, useFlats);
}

/**
 * Umkehrung zu chordNamer: ein angezeigter (transponierter) Akkord so, wie er in den Text gehört –
 * zurücktransponiert, in der Schreibweise der Originaltonart.
 * @returns {(chord: string) => string}
 */
export function chordWriter(song, opts = {}) {
  const steps = opts.transpose || 0;
  if (!steps) return (c) => c;
  const useFlats = shouldUseFlats('auto', song.meta.key || firstChord(song), 0);
  return (c) => transposeChord(c, -steps, useFlats);
}

/** Nur http(s)-Links (kein javascript: o. Ä.); ohne Schema wird https angenommen. */
export function safeLink(text) {
  const tv = String(text || '').trim();
  if (!tv) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(tv) ? tv : `https://${tv}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

/**
 * Ein Lied als HTML darstellen (Vorschau, Spielmodus, Druck).
 * @param {object} song  Ergebnis von parseChordPro
 * @param {{transpose?: number, accidentals?: 'auto'|'sharp'|'flat', expandChorus?: boolean, harp?: {harp: string, map: Map<string, string|null>|null}|null}} [opts]
 *   harp: Harp-Hilfe (core/harp-transpose.js harpView) – Harp im Kopf, ggf. umgeschriebene Tabs
 *   expandChorus: {chorus} schreibt den letzten Refrain noch einmal ganz aus (sonst nur „→ Refrain“, z. B. im Druck)
 *   arrange: Abschnitte im Ablauf ({meta: order …}) zeigen, Wiederholungen ausgeschrieben
 *   diagrams: Griffbilder – {instrument: 'guitar'|'ukulele', leftHanded, hide: Set bekannter Griffe (chordKey)}
 * @returns {HTMLElement}
 */
export function renderSong(song, opts = {}) {
  // umgeschriebene Tabs reisen an der Namensfunktion mit bis zu chordSpan
  const namer = chordNamer(song, opts);
  const chordName = Object.assign((c) => namer(c), { harpMap: opts.harp?.map || null });
  const steps = opts.transpose || 0;
  const key = song.meta.key;
  const untouched = steps === 0 && (opts.accidentals || 'auto') === 'auto';
  const useFlats = shouldUseFlats(opts.accidentals || 'auto', key || firstChord(song), steps);

  const article = el('article', 'song');
  const header = el('header', 'song-header');
  const h1 = el('h1', 'song-title', song.meta.title || t('list.untitled'));
  if (song.meta.number) h1.prepend(el('span', 'song-number', song.meta.number)); // {meta: number 34}
  header.append(h1);
  for (const st of song.meta.subtitle || []) header.append(el('p', 'song-subtitle', st));
  // Erscheinungsjahr ({year: 1972}) hinter dem Interpreten, ohne Interpret in der Infozeile
  const year = String(song.meta.year || '').trim();
  if (song.meta.artist?.length) {
    const artist = el('p', 'song-artist', song.meta.artist.join(', '));
    if (year) artist.append(el('span', 'song-year', ` (${year})`));
    header.append(artist);
  }

  const info = [];
  if (year && !song.meta.artist?.length) info.push(year);
  if (key) info.push(t('content.keyInfo', { key: untouched ? key : transposeKey(key, steps, useFlats) }));
  if (song.meta.capo && Number(song.meta.capo) > 0) info.push(t('render.song-view.capoCapoBund', { capo: song.meta.capo }));
  else if (song.meta.capo && !/^0*$/.test(song.meta.capo)) info.push(t('capo-help.capoCapo', { capo: song.meta.capo }));
  if (opts.harp && (song.meta.harp || opts.harp.map)) info.push(t(opts.harp.map ? 'content.harpInfoRewritten' : 'content.harpInfo', { harp: opts.harp.harp }));
  if (steps) info.push(t('content.transposed', { steps: `${steps > 0 ? '+' : ''}${steps}` }));
  if (song.meta.order && !opts.arrange) info.push(t('content.orderInfo', { order: orderTokens(song.meta.order).join(' ') }));
  if (song.meta.time) info.push(t('song.timeChip', { time: song.meta.time }));
  if (song.meta.tempo) info.push(/^\d+$/.test(song.meta.tempo) ? `♩ = ${song.meta.tempo}` : song.meta.tempo);
  if (info.length) header.append(el('p', 'song-info', info.join(' · ')));
  // Link zum Anhören ({meta: link …}); im Druck steht stattdessen ein QR-Code (print/songbook.js)
  const link = safeLink(song.meta.link);
  if (link) {
    const a = el('a', 'song-link', t('render.song-view.anhoeren'));
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = link;
    header.append(a);
  }

  // Griffbilder aller Akkorde (in der gespielten, also transponierten Form)
  const names = usedChords(song).map(chordName);
  // diagrams: Instrument, Linkshänder; hide = bekannte Griffe (Schlüssel aus core/playable.js), die kein Bild brauchen
  const dg = opts.diagrams || {};
  const diagrams = [...new Set(names)]
    .filter((n) => !dg.hide?.has(chordKey(n)))
    .map((n) => chordDiagram(n, { ...dg, defined: song.defines?.[n] })) // {define:} im Lied geht vor
    .filter(Boolean);
  if (diagrams.length) {
    const box = el('div', 'chord-diagrams');
    box.append(...diagrams);
    header.append(box);
  }
  article.append(header);

  const body = el('div', 'song-body');
  const ctx = { meta: song.meta, steps, expandChorus: Boolean(opts.expandChorus), lastChorus: null };
  // Ablauf ({meta: order S1 R S2 R}) – nur wo gewünscht (Vorschau, Spielmodus); im Druck steht er im Kopf
  const arranged = opts.arrange ? arrangeSong(song, song.meta.order) : null;
  const sequence = arranged ? arranged.blocks : song.blocks.map((block) => ({ block, again: false }));
  for (const { block, again } of sequence) {
    const node = renderBlock(block, chordName, ctx);
    if (again) node.classList.add('block--again');
    body.append(node);
    if (block.kind === 'chorus') ctx.lastChorus = block; // {chorus} wiederholt den letzten Refrain
  }
  article.append(body);
  // Urheberrecht ({copyright: …}) klein unter dem Lied
  const copyright = String(song.meta.copyright || '').trim();
  if (copyright) article.append(el('footer', 'song-copyright', /^(©|\(c\)|copyright)/i.test(copyright) ? copyright : `© ${copyright}`));
  return article;
}
