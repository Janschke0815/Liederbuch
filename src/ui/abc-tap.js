// Noten per Antippen ändern – im Akkord-Modus (PC: Knopf „Akkorde“ über der Vorschau, Handy: Bearbeiten →
// „Akkorde“), wie bei „Noten prüfen“ nach dem Bild-Import. Eine Note antippen öffnet eine Leiste:
// höher/tiefer, Länge, Punkt, Vorzeichen, Note ↔ Pause, Note oder Taktstrich danach, löschen.
// Jede Änderung wird im ABC-Text des Liedes umgeschrieben (Logik: core/abc-edit.js).
//
// Welche Note: abcjs merkt sich je gezeichneter Note die Stelle im ABC-Text (startChar/endChar). Der
// Renderer schreibt an jeden Notenabschnitt, aus welchen Zeilen des Liedtexts seine Notenzeilen stammen
// (data-srcs). Am Handy ist die Akkord-Ansicht eine Kopie der Vorschau – die abcjs-Daten hängen an der
// Vorschau, darum wird über die Reihenfolge der Noten dorthin übersetzt.

import { t } from '../i18n/index.js';
import { abcChords } from '../core/abc.js';
import { copyNote, describeNote, editNote, noteChord, parseNote, setNoteChord, unitLength } from '../core/abc-edit.js';
import { songChords } from '../core/chord-place.js';
import { parseChordPro } from '../core/chordpro.js';
import { isChord } from '../core/chords.js';
import { chordNamer, chordWriter } from '../render/song-view.js';
import { state } from './app-state.js';
import { active } from './chord-tap.js';
import { $, $$, toast } from './dom.js';
import { findShortcut, SHORTCUTS } from './shortcuts.js';
import { editor, preview, setEditorText } from './song.js';

const chordView = $('#chord-view');
const NOTES = '.abcjs-note, .abcjs-rest, .abcjs-bar'; // auch Taktstriche
// Taktstrich-Arten zum Umschalten
// Taktstrich-Arten: ABC, Name, Beschriftung des Knopfs; Klammern für den 1./2. Durchgang (Volta)
const BARS = [
  ['|', 'einfach', '|'], ['||', 'doppelt', '||'], ['|]', t('abc-tap.schluss'), '|]'],
  ['|:', t('abc-tap.wiederholungAnfang'), t('abc-tap.wdhAnfang')], [':|', t('abc-tap.wiederholungEnde'), t('abc-tap.wdhEnde')], ['::', t('abc-tap.wiederholungEndeUndAnfang'), t('abc-tap.endeAnfang')],
  ['|1', t('abc-tap.klammer1ErsterDurchgang'), t('abc-tap.1Klammer')], [':|2', t('abc-tap.wiederholungEndeKlammer2'), t('abc-tap.2Klammer')],
];
// Längen-Knöpfe (wie in „Noten prüfen“, dort in Achteln) als Dauer
const LENGTHS = { len8: 1, len4: 0.5, len2: 0.25, len1: 0.125, 'len0.5': 0.0625 };
let pick = null; // { host, k, srcLine, c0, c1, el }

/** Alle Noten, Pausen und Taktstriche einer gezeichneten Melodie in Reihenfolge (abcjs-Elemente). */
function tuneElems(tune) {
  const out = [];
  for (const line of tune?.lines || []) {
    for (const staff of line.staff || []) {
      for (const voice of staff.voices || []) for (const el of voice) if ((el.el_type === 'note' || el.el_type === 'bar') && el.abselem) out.push(el);
    }
  }
  return out;
}

/** Stelle im Liedtext (Zeile, Spalten) einer abcjs-Note in der Vorschau-Notenzeile k. */
function sourceOf(score, el) {
  const srcs = JSON.parse(score.dataset.srcs || 'null');
  if (!srcs) return null;
  const text = score.dataset.abc;
  const before = text.slice(0, el.startChar);
  const line = before.split('\n').length - 1;
  const c0 = el.startChar - (before.lastIndexOf('\n') + 1);
  const head = text.split('\n').length - srcs.length;
  const src = srcs[line - head];
  if (src === undefined) return null;
  return { srcLine: src, c0, c1: c0 + (el.endChar - el.startChar) };
}

const lines = () => editor.value.replace(/\r\n?/g, '\n').split('\n');

/** Gezeichnetes Element einer abcjs-Note in der Vorschau. */
const svgOf = (el, score) => [...score.querySelectorAll(NOTES)].find((n) => el.abselem.elemset?.some((x) => x === n || x.contains?.(n) || n.contains?.(x)));

/** Gezeichnete Note (im Ort host) markieren. */
function mark(host, k, el) {
  for (const m of $$('.abc-picked')) m.classList.remove('abc-picked');
  const score = preview.querySelectorAll('.abc-score')[k];
  const inPreview = svgOf(el, score);
  if (!inPreview) return null;
  // am Handy: dieselbe Stelle in der Kopie (Akkord-Ansicht)
  const i = [...score.querySelectorAll(NOTES)].indexOf(inPreview);
  const shown = host === preview ? inPreview : host.querySelectorAll('.abc-score')[k]?.querySelectorAll(NOTES)[i];
  shown?.classList.add('abc-picked');
  return shown;
}

function close() {
  pick?.el.remove();
  pick = null;
  for (const m of $$('.abc-picked')) m.classList.remove('abc-picked');
  removeEventListener('pointerdown', onOutside, true);
  removeEventListener('keydown', onKey, true);
}
function onOutside(e) {
  if (pick && !pick.el.contains(e.target) && !e.target.closest('.abc-score')) close();
}
function onKey(e) {
  if (!pick || e.target.closest('input, textarea')) return;
  if (e.key === 'Escape') {
    e.stopPropagation();
    close();
    return;
  }
  const s = findShortcut(e, SHORTCUTS.omr);
  if (!s) return;
  e.preventDefault();
  e.stopPropagation();
  act(s.id);
}

/** Note Nummer index in Notenabschnitt k wählen (Leiste öffnen bzw. neu füllen). */
function open(host, k, index) {
  const score = preview.querySelectorAll('.abc-score')[k];
  const elems = tuneElems(score?.tune);
  const el = elems[index];
  const where = el && sourceOf(score, el);
  if (!where) {
    toast(t('abc-tap.dieseNotenLassenSich'));
    return;
  }
  const shown = mark(host, k, el);
  const token = lines()[where.srcLine].slice(where.c0, where.c1);
  if (!pick) {
    const box = document.createElement('div');
    box.className = 'chord-pick note-pick';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', t('omr.noteAendern'));
    document.body.append(box);
    pick = { el: box };
    addEventListener('pointerdown', onOutside, true);
    addEventListener('keydown', onKey, true);
  }
  Object.assign(pick, { host, k, index, count: elems.length, unit: unitLength(score.dataset.abc), ...where, token, isBar: el.el_type === 'bar' });
  render();
  // neben der Note (Handy: unten als Leiste, CSS)
  const r = shown?.getBoundingClientRect();
  if (r) {
    const b = pick.el.getBoundingClientRect();
    pick.el.style.left = `${Math.max(8, Math.min(r.left - 20, innerWidth - b.width - 8))}px`;
    pick.el.style.top = `${r.bottom + 12 + b.height > innerHeight - 8 ? Math.max(8, r.top - b.height - 12) : r.bottom + 12}px`;
    // Handy: Leiste liegt unten – die Note darüber sichtbar halten
    const top = pick.el.getBoundingClientRect().top;
    const scroller = host === preview ? host.closest('.preview-scroll') : chordView;
    if (r.bottom > top - 8 && r.top < pick.el.getBoundingClientRect().bottom) scroller?.scrollBy({ top: r.bottom - top + 40 });
  }
}

function render() {
  const { el, token, index, count, unit } = pick;
  const btn = (label, title, id) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, title, onclick: () => act(id) });
  const head = document.createElement('div');
  head.className = 'cp-head';
  const where = document.createElement('span');
  where.className = 'cp-where';
  const barName = BARS.find(([tv]) => tv === token.trim())?.[1] || token.trim();
  if (pick.isBar) where.append(t('abc-tap.barLabel'), Object.assign(document.createElement('strong'), { textContent: barName }));
  else where.append(t('abc-tap.noteLabel'), Object.assign(document.createElement('strong'), { textContent: describeNote(token, unit) || token }));
  const prev = btn('◀', t('abc-tap.vorherigeNote'), 'prev');
  const next = btn('▶', t('abc-tap.naechsteNote'), 'next');
  prev.className = next.className = 'icon-btn';
  prev.disabled = index === 0;
  next.disabled = index >= count - 1;
  const x = btn('✕', t('abc-tap.schliessenEsc'), 'close');
  x.className = 'icon-btn';
  head.append(where, prev, next, x);
  const group = (...items) => {
    const g = document.createElement('div');
    g.className = 'np-group';
    g.append(...items.map(([label, title, id]) => btn(label, title, id)));
    return g;
  };
  if (pick.isBar) {
    const kinds = (list) => {
      const g = group(...list.map(([tv, name, label]) => [label, name, `barkind:${tv}`]));
      [...g.children].forEach((b, i) => list[i][0] === token.trim().replace(/\s+/g, '') && b.setAttribute('aria-pressed', 'true'));
      return g;
    };
    el.replaceChildren(head, kinds(BARS.slice(0, 3)), kinds(BARS.slice(3)), group([t('omr.note'), t('omr.noteDanachEinfuegen'), 'insert'], [t('abc-tap.loeschen'), t('abc-tap.taktstrichLoeschenEntf'), 'delete']));
    return;
  }
  el.replaceChildren(
    head,
    chordRow(),
    group(['▲', t('omr.hoeher'), 'up'], ['▼', t('omr.tiefer'), 'down'], ['♯', t('omr.kreuz'), 'sharp'], ['♭', 'B (B)', 'flat'], ['♮', t('omr.aufloeserN'), 'natural']),
    group(['1', t('omr.ganze1'), 'len8'], ['½', t('omr.halbe2'), 'len4'], ['¼', t('omr.viertel4'), 'len2'], ['⅛', t('omr.achtel8'), 'len1'], ['1/16', t('omr.sechzehntel6'), 'len0.5'], ['•', t('omr.punkt'), 'dot']),
    group([t('omr.pause'), t('omr.notePauseP'), 'rest'], [t('omr.note'), t('omr.noteDanachEinfuegen'), 'insert'], ['|', t('omr.taktstrichDanach'), 'bar'], [t('abc-tap.loeschen'), t('omr.loeschenEntf'), 'delete']),
  );
}

/** Akkordnamen wie in der Vorschau (transponiert) und zurück in den Text. */
function names() {
  const song = parseChordPro(editor.value);
  const opts = { transpose: state.current?.transpose || 0, accidentals: state.current?.accidentals || 'auto' };
  return { show: chordNamer(song, opts), write: chordWriter(song, opts) };
}

/** Akkord über der Note: Akkorde des Liedes, anderer Akkord, entfernen. */
function chordRow() {
  const { show, write } = names();
  const current = noteChord(pick.token);
  const score = preview.querySelectorAll('.abc-score')[pick.k];
  const all = [...new Set([...songChords(editor.value), ...abcChords(score?.dataset.abc || '')])].filter(isChord);
  const box = document.createElement('div');
  box.className = 'np-chords';
  box.append(Object.assign(document.createElement('span'), { className: 'hint', textContent: t('abc-tap.akkordDarueber') }));
  const btn = (label, title, onclick, cls = '') => Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label, title, onclick });
  for (const c of all) {
    const b = btn(show(c), t('abc-tap.akkordShowUeberDiese', { show: show(c) }), () => act(`chord:${c}`), 'cp-chord');
    if (current === c) b.setAttribute('aria-pressed', 'true');
    box.append(b);
  }
  const form = document.createElement('form');
  form.className = 'cp-custom';
  form.hidden = true;
  const input = Object.assign(document.createElement('input'), { placeholder: 'z. B. Em7', autocomplete: 'off', spellcheck: false, autocapitalize: 'off' });
  input.setAttribute('aria-label', t('chord-tap.akkord'));
  const ok = btn(t('abc-tap.setzen'), '', null, 'primary');
  ok.type = 'submit';
  form.append(input, ok);
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!isChord(name)) {
      toast(t('abc-tap.nameIstKeinAkkord', { name }));
      input.focus();
      return;
    }
    act(`chord:${write(name)}`);
  };
  box.append(btn(t('abc-tap.anderer'), t('abc-tap.anderenAkkordEingeben'), () => { form.hidden = false; input.focus(); }, 'link-btn'));
  if (current) box.append(btn('entfernen', t('abc-tap.akkordUeberDieserNote'), () => act('chord-remove'), 'link-btn danger'));
  const wrap = document.createElement('div');
  wrap.append(box, form);
  return wrap;
}

/** Änderung anwenden und danach dieselbe (bzw. die neue) Note wieder wählen. */
function act(id) {
  if (!pick) return;
  if (id === 'close') return close();
  const { host, k, index, srcLine, c0, c1, token, unit } = pick;
  if (id === 'prev' || id === 'next') return open(host, k, index + (id === 'next' ? 1 : -1));
  const all = lines();
  const line = all[srcLine];
  let next = line;
  let select = index;
  if (id === 'delete') {
    next = (line.slice(0, c0) + line.slice(c1)).replace(/ {2,}/g, ' ');
    select = Math.max(0, index - (index >= pick.count - 1 ? 1 : 0));
  } else if (id === 'insert') {
    // hinter einem Taktstrich: Kopie der Note davor (sonst ein H)
    const prevNote = pick.isBar ? noteBefore() : token;
    next = `${line.slice(0, c1)} ${prevNote ? copyNote(prevNote) : 'B'}${line.slice(c1)}`;
    select = index + 1;
  } else if (id.startsWith('chord:') || id === 'chord-remove') {
    if (pick.isBar || !parseNote(token)) return;
    next = line.slice(0, c0) + setNoteChord(token, id === 'chord-remove' ? null : id.slice(6)) + line.slice(c1);
  } else if (id.startsWith('barkind:')) {
    if (!pick.isBar) return;
    next = line.slice(0, c0) + id.slice(8) + line.slice(c1);
  } else if (pick.isBar) {
    return; // Tonhöhe, Länge … gibt es beim Taktstrich nicht
  } else if (id === 'bar') {
    next = `${line.slice(0, c1)} |${line.slice(c1)}`;
  } else {
    const op = LENGTHS[id] ? `len:${LENGTHS[id]}` : id;
    const changed = editNote(token, op, unit);
    if (changed === token || !parseNote(token)) return;
    next = line.slice(0, c0) + changed + line.slice(c1);
  }
  if (next === line) return;
  all[srcLine] = next;
  const before = editor.value;
  setEditorText(all.join('\n'), true);
  if (id === 'delete' || id === 'insert') {
    const what = id === 'insert' ? t('abc-tap.noteEingefuegt') : pick.isBar ? t('abc-tap.taktstrichGeloescht') : t('abc-tap.noteGeloescht');
    toast(what, { action: t('common.undo'), onAction: () => setEditorText(before, true) });
  }
  reopen(host, k, select);
}

/** Text der letzten Note vor dem gewählten Taktstrich (in derselben Notenzeile des Liedtexts). */
function noteBefore() {
  const score = preview.querySelectorAll('.abc-score')[pick.k];
  const elems = tuneElems(score?.tune);
  for (let i = pick.index - 1; i >= 0; i--) {
    if (elems[i].el_type !== 'note') continue;
    const w = sourceOf(score, elems[i]);
    if (w) return lines()[w.srcLine].slice(w.c0, w.c1);
  }
  return '';
}

/** Nach dem Neuzeichnen der Vorschau dieselbe Note wieder wählen. */
function reopen(host, k, index) {
  const old = pick.token;
  let tries = 0;
  const wait = () => {
    const score = preview.querySelectorAll('.abc-score')[k];
    const fresh = score?.tune && tuneElems(score.tune).length && score.querySelector(NOTES)?.isConnected;
    if (fresh && (pick?.drawn !== score.tune || tries > 20)) {
      if (!pick) return;
      pick.drawn = score.tune;
      open(host, k, Math.min(index, tuneElems(score.tune).length - 1));
      return;
    }
    if (++tries < 40) setTimeout(wait, 50);
    else close();
  };
  if (pick) pick.drawn = preview.querySelectorAll('.abc-score')[k]?.tune;
  setTimeout(wait, 50, old);
}

/**
 * Note, Pause oder Taktstrich nahe der Tippstelle: waagerecht höchstens 14 px (Taktstriche 8 px) neben dem
 * gezeichneten Element, senkrecht innerhalb seiner Notenzeile (±12 px) – sonst null.
 */
function nearest(scoreEl, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of scoreEl.querySelectorAll(NOTES)) {
    const r = n.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    const bar = n.classList.contains('abcjs-bar');
    const dx = Math.max(0, r.left - x, x - r.right);
    const dy = Math.max(0, r.top - y, y - r.bottom);
    if (dx > (bar ? 8 : 14) || dy > 12) continue;
    const d = dx + dy;
    if (d < bestD) [best, bestD] = [n, d];
  }
  return best;
}

/** Antippen einer Note in der Vorschau (PC) bzw. Akkord-Ansicht (Handy). */
function onTap(host) {
  return (e) => {
    if (!active(host)) return;
    const scoreEl = e.target.closest('.abc-score');
    if (!scoreEl) return;
    // Noten und Taktstriche sind klein bzw. dünn: auch knapp daneben zählt – das Nächstgelegene
    const note = e.target.closest(NOTES) || nearest(scoreEl, e.clientX, e.clientY);
    if (!note) return;
    e.preventDefault();
    e.stopPropagation();
    const k = [...host.querySelectorAll('.abc-score')].indexOf(scoreEl);
    // in die Vorschau übersetzen (dort hängen die abcjs-Daten) und die Note in der Melodie suchen
    const score = preview.querySelectorAll('.abc-score')[k];
    const inPreview = score?.querySelectorAll(NOTES)[[...scoreEl.querySelectorAll(NOTES)].indexOf(note)];
    const index = tuneElems(score?.tune).findIndex((el) => svgOf(el, score) === inPreview);
    if (index >= 0) open(host, k, index);
  };
}
preview.addEventListener('click', onTap(preview), true);
chordView.addEventListener('click', onTap(chordView), true);
addEventListener('songopened', close);
