// Akkorde per Antippen. Am Handy: Bearbeiten → „Text | Akkorde“ – unter „Akkorde“ steht das Lied wie in
// der Vorschau, Antippen setzt Akkorde. Am PC: Knopf „Akkorde“ in der Leiste über der Vorschau.
// Ein Tipp öffnet eine Auswahl mit den Akkorden des Liedes, „anderer Akkord …“ und „entfernen“; der
// Akkord landet im ChordPro-Text (Logik ohne Bildschirm: core/chord-place.js).
// Außerdem: angetippte Akkorde und Harp-Tabs verschieben (◀ ▶, Pfeiltasten, Ziehen mit Maus oder Finger),
// Entf löscht, und „✎ Text“ (am PC auch Doppelklick) ändert den Text der Zeile – Akkorde und Tabs bleiben
// dabei an ihren Buchstaben (replaceLineText); dazu neue Zeile darunter und Zeile löschen.
//
// Welche Textzeile: data-src an jeder .line (Renderer). Welche Spalte: sichtbare Liedtext-Zeichen der
// Zeile vor der getippten Stelle zählen (Akkord-Spans und unsichtbare Leerzeichen zählen nicht), dann
// am Wort- bzw. Silbenanfang einrasten (snapColumn). Ein Tipp auf einen Akkord wählt genau diesen.

import { t } from '../i18n/index.js';
import { parseChordPro } from '../core/chordpro.js';
import { isChord } from '../core/chords.js';
import {
  chordAt, deleteLine, harpAt, insertLine, mapColumn, markColumns, marksOnly, moveMarkAt, padLine, removeChordAt, removeHarpAt, replaceLineText, setChordAt, setHarpAt,
  snapColumn, songHarps, visibleColumns,
} from '../core/chord-place.js';
import { QUALITIES, ROOTS, chordSource, copyBlockChords, suggestChords } from '../core/chord-suggest.js';
import { isHarpTab } from '../core/harp.js';
import { harpToolsOn } from '../modes.js';
import { prefs } from '../prefs.js';
import { chordNamer, chordWriter } from '../render/song-view.js';
import { readOnly, state } from './app-state.js';
import { $, $$, isMobile, toast } from './dom.js';
import { editor, preview, setEditorText } from './song.js';

const toggle = $('#btn-chordtap'); // PC
const pane = $('.pane-editor');
const chordView = $('#chord-view');
const chordSheet = $('#chord-view-sheet');
let previewOn = false; // PC: Antippen in der Vorschau an
let pick = null; // offene Auswahl: { src, col, mode, el, lineEl, host, scroller, keep, origin }

const visibleLen = (s) => s.replace(/​/g, '').length;
const isChordText = (n) => n.parentElement?.closest('.chord, .chord-top');
const lyricNodes = (lineEl) => {
  const out = [];
  const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!isChordText(n)) out.push(n);
  return out;
};

/** Sichtbare Spalte in einer gerenderten Zeile – an Textstelle (node, offset) oder vor einem Akkord-Element. */
function columnIn(lineEl, { node, offset = 0, before = null }) {
  const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
  let col = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (before && (before.contains(n) || before.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) return col;
    if (n === node) return col + visibleLen(n.data.slice(0, offset));
    if (!isChordText(n)) col += visibleLen(n.data);
  }
  return col;
}

/** Textstelle unter dem Finger/Mauszeiger. */
function caretAt(x, y) {
  const p = document.caretPositionFromPoint?.(x, y);
  if (p) return { node: p.offsetNode, offset: p.offset };
  const r = document.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, offset: r.startOffset } : null;
}

// ---------- Wo Antippen gilt ----------

/** Handy: Bearbeiten-Ansicht „Text“ oder „Akkorde“ (gemerkt). */
function setEditMode(mode) {
  const m = mode === 'chords' && !readOnly ? 'chords' : 'text';
  pane.dataset.edit = m;
  for (const b of $$('.edit-mode button')) b.setAttribute('aria-checked', String(b.dataset.edit === m));
  prefs.set('editMode', m);
  if (m === 'chords') syncChordView();
  else closePick();
}
for (const b of $$('.edit-mode button')) b.onclick = () => setEditMode(b.dataset.edit);

/** Akkord-Ansicht am Handy: dieselbe Darstellung wie die Vorschau. */
function syncChordView() {
  if (pane.dataset.edit !== 'chords') return;
  chordSheet.replaceChildren(...[...preview.childNodes].map((n) => n.cloneNode(true)));
  chordSheet.querySelector('.chord-caret')?.remove();
}
addEventListener('previewrendered', () => {
  syncChordView();
  if (pick?.keep) {
    // eigene Änderung (verschieben, Text): Auswahl bleibt offen, an der neu gezeichneten Zeile
    pick.keep = false;
    const lineEl = pick.host.querySelector(`.line[data-src="${pick.src}"]`);
    if (lineEl) {
      pick.lineEl = lineEl;
      render();
      return;
    }
  }
  if (pick && !pick.lineEl.isConnected) closePick(); // neu gezeichnet (z. B. Abgleich) – Auswahl passt nicht mehr
});
// Noten zeichnet die Vorschau erst danach (abcjs lädt nach) – dann noch einmal kopieren, sonst fehlen sie hier
preview.addEventListener('scoresrendered', () => {
  if (pick) return; // Auswahl offen (Akkord oder Note): nicht unter ihr austauschen
  syncChordView();
});

/** PC: Antippen in der Vorschau an/aus. */
function setPreviewOn(value) {
  previewOn = value && !readOnly && Boolean(state.current);
  toggle.setAttribute('aria-pressed', String(previewOn));
  preview.classList.toggle('chordtap-on', previewOn);
  $('#chord-hint-preview').hidden = !previewOn;
  if (!previewOn) closePick();
}
toggle.onclick = () => setPreviewOn(!previewOn);
$('#chordtap-done').onclick = () => setPreviewOn(false);

addEventListener('songopened', () => {
  toggle.hidden = readOnly || !state.current;
  $('.edit-mode').hidden = readOnly;
  setPreviewOn(false);
  closePick();
});
setEditMode(prefs.get('editMode'));

/**
 * Ist Antippen (Akkorde, auch Noten: ui/abc-tap.js) an diesem Ort gerade an?
 * @param {HTMLElement} host  Vorschau (PC) oder Akkord-Ansicht (Handy)
 * @returns {boolean}
 */
export const active = (host) => (host === preview ? previewOn && !isMobile() : pane.dataset.edit === 'chords' && isMobile());

function onTap(host) {
  return (e) => {
    if (!active(host)) return;
    if (dragged) {
      // Klick am Ende des Ziehens: nicht noch eine Auswahl öffnen
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const lineEl = e.target.closest('.line[data-src]');
    if (!lineEl || !state.current) return;
    e.preventDefault();
    e.stopPropagation();
    const src = Number(lineEl.dataset.src);
    const chordEl = e.target.closest('.chord:not(.annotation):not(.harp), .chord-top');
    const harpEl = e.target.closest('.chord.harp');
    // Harp-Tab angetippt oder Zeile nur mit Harp-Tabs: Auswahl für Mundharmonika
    const mode = harpEl || lineEl.classList.contains('line--harp-only') ? 'harp' : 'chord';
    let col;
    if (harpEl) {
      col = columnIn(lineEl, { before: harpEl.closest('.seg') || harpEl }); // genau dieser Tab
    } else if (chordEl) {
      col = columnIn(lineEl, { before: chordEl.closest('.seg') || chordEl }); // genau dieser Akkord
    } else {
      const c = caretAt(e.clientX, e.clientY);
      if (c && lineEl.contains(c.node) && !isChordText(c.node)) col = columnIn(lineEl, c);
      else {
        const r = lineEl.getBoundingClientRect(); // neben dem Text: Anfang bzw. Ende der Zeile
        col = e.clientX > r.left + r.width / 2 ? Infinity : 0;
      }
      col = snapColumn(editor.value, src, col);
    }
    if (pick && pick.src === src && pick.mode === 'text') return; // Text wird gerade bearbeitet
    openPick({ src, col, lineEl, mode, host, scroller: host === preview ? host.closest('.preview-scroll') : chordView }, e.clientX, e.clientY);
  };
}
preview.addEventListener('click', onTap(preview), true);
chordView.addEventListener('click', onTap(chordView), true);

// PC: Doppelklick auf den Liedtext ändert den Text der Zeile (das Wort ist gleich markiert)
for (const host of [preview, chordView]) {
  host.addEventListener('dblclick', (e) => {
    if (!active(host) || !pick || e.target.closest('.chord')) return;
    const lineEl = e.target.closest('.line[data-src]');
    if (!lineEl || Number(lineEl.dataset.src) !== pick.src) return;
    e.preventDefault();
    getSelection()?.removeAllRanges();
    pick.mode = 'text';
    render();
  });
}

/** Spalte an einer Bildschirmstelle in einer Zeile (für das Ziehen): genau dort, ohne Einrasten. */
function columnAtPoint(lineEl, x, y) {
  const seg = document.elementFromPoint(x, y)?.closest('.seg');
  const c = caretAt(x, y);
  if (c && lineEl.contains(c.node) && !isChordText(c.node)) return columnIn(lineEl, c);
  if (seg && lineEl.contains(seg)) return columnIn(lineEl, { before: seg }); // über einem Akkord: Anfang der Silbe
  const r = lineEl.getBoundingClientRect();
  return x > r.left + r.width / 2 ? Infinity : 0;
}

// ---------- Ziehen: Akkord oder Harp-Tab mit Maus bzw. Finger an eine andere Stelle ----------

let drag = null; // { kind, name, src, col, el, ghost, x, y, host, target }
let dragged = false; // gerade gezogen – der folgende Klick zählt nicht

function onDragStart(host) {
  return (e) => {
    if (!active(host) || e.button > 0) return;
    const el = e.target.closest('.chord:not(.annotation)');
    const lineEl = el?.closest('.line[data-src]');
    if (!el || !lineEl || !state.current) return;
    const kind = el.classList.contains('harp') ? 'harp' : 'chord';
    const src = Number(lineEl.dataset.src);
    const col = columnIn(lineEl, { before: el.closest('.seg') || el });
    if (e.pointerType === 'mouse') e.preventDefault(); // keine Textauswahl beim Ziehen
    drag = { kind, src, col, el, host, x: e.clientX, y: e.clientY, ghost: null, target: null, id: e.pointerId };
  };
}

function onDragMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    closePick();
    drag.ghost = Object.assign(document.createElement('div'), { className: `mark-ghost${drag.kind === 'harp' ? ' harp' : ''}`, textContent: drag.el.textContent });
    document.body.append(drag.ghost);
    drag.el.classList.add('mark-dragging');
    drag.el.setPointerCapture?.(e.pointerId);
  }
  e.preventDefault();
  drag.ghost.style.left = `${e.clientX}px`;
  drag.ghost.style.top = `${e.clientY}px`;
  drag.ghost.hidden = true;
  const lineEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('.line[data-src]');
  drag.ghost.hidden = false;
  removeCaret();
  drag.target = null;
  if (!lineEl || !drag.host.contains(lineEl)) return;
  const src = Number(lineEl.dataset.src);
  const col = Math.min(columnAtPoint(lineEl, e.clientX, e.clientY), lineText(src).length);
  drag.target = { src, col };
  placeCaret(lineEl, col);
}

function onDragEnd(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.ghost) return; // nur angetippt: das macht der Klick
  d.ghost.remove();
  d.el.classList.remove('mark-dragging');
  removeCaret();
  dragged = true;
  setTimeout(() => { dragged = false; }, 400); // falls kein Klick mehr folgt (Finger)
  if (e.type === 'pointercancel' || !d.target) return;
  const label = d.kind === 'harp' ? t('chord-tap.harpTextcontent', { textContent: d.el.textContent }) : t('chord-tap.akkordTextcontent', { textContent: d.el.textContent });
  const tv = moveMarkAt(editor.value, d.src, d.col, d.kind, d.target.src, d.target.col);
  if (tv !== editor.value) apply(tv, t('chord-tap.labelVerschoben', { label }));
}

for (const host of [preview, chordView]) host.addEventListener('pointerdown', onDragStart(host), true);
addEventListener('pointermove', onDragMove, { passive: false });
addEventListener('pointerup', onDragEnd);
addEventListener('pointercancel', onDragEnd);

// ---------- Einfügestrich ----------

/** Senkrechten Strich an Spalte col in die gerenderte Zeile setzen. */
function placeCaret(lineEl, col) {
  lineEl.querySelector('.chord-caret')?.remove();
  const mark = Object.assign(document.createElement('span'), { className: 'chord-caret' });
  mark.setAttribute('aria-hidden', 'true');
  let left = col;
  const nodes = lyricNodes(lineEl).filter((n) => visibleLen(n.data) > 0);
  for (const [i, n] of nodes.entries()) {
    const len = visibleLen(n.data);
    // genau am Ende eines Textstücks: an den Anfang des nächsten (dort steht die Silbe, um die es geht)
    if (left < len || (left === len && i === nodes.length - 1)) {
      // Offset im Knoten: unsichtbare Leerzeichen überspringen
      let off = 0;
      for (let seen = 0; off < n.data.length && seen < left; off++) if (n.data[off] !== '​') seen++;
      if (off === 0) n.parentNode.insertBefore(mark, n);
      else if (off >= n.data.length) n.parentNode.insertBefore(mark, n.nextSibling);
      else n.parentNode.insertBefore(mark, n.splitText(off));
      return;
    }
    left -= len;
  }
  lineEl.append(mark); // Zeilenende
}

function removeCaret() {
  for (const m of $$('.chord-caret')) {
    const parent = m.parentNode;
    m.remove();
    parent?.normalize();
  }
}

// ---------- Auswahl ----------

function lineText(src, text = editor.value) {
  return visibleColumns(text.replace(/\r\n?/g, '\n').split('\n')[src] ?? '').text;
}

/**
 * Wo die Auswahl wirkt, als Text für die Kopfzeile: „vor „|sweet““ – in einer Zeile ohne Text (Intro)
 * stattdessen „Stelle 3 von 8“ und was dort schon steht („über Harp -5“ bzw. „unter Akkord C“).
 */
function whereLabel(src, col, text, kind) {
  if (marksOnly(editor.value, src)) {
    const cols = markColumns(editor.value, src);
    const i = cols.indexOf(col);
    const pos = i >= 0 ? t('chord-tap.stelleXVonLength', { x: i + 1, length: cols.length }) : t('chord-tap.neueStelle');
    const other = kind === 'harp' ? chordAt(editor.value, src, col) : harpAt(editor.value, src, col);
    const with_ = other ? (kind === 'harp' ? t('chord-tap.unterAkkordX', { x: names().show(other) }) : t('chord-tap.ueberHarpOther', { other })) : '';
    return [`${kind === 'harp' ? t('chord-tap.harp') : t('chord-tap.akkord')}: `, pos + with_];
  }
  const left = text.lastIndexOf(' ', col - 1) + 1;
  let right = text.indexOf(' ', col);
  if (right < 0) right = text.length;
  return [kind === 'harp' ? t('chord-tap.vor') : t('chord-tap.akkordVor'), `${text.slice(left, col)}|${text.slice(col, right)}`.trim() || '|', '“'];
}

function closePick() {
  pick?.el.remove();
  pick = null;
  removeCaret();
  removeEventListener('pointerdown', onOutside, true);
  removeEventListener('keydown', onKey, true);
}
function onOutside(e) {
  if (pick && !pick.el.contains(e.target) && !e.target.closest('.line[data-src], .ctx-menu')) closePick();
}
function onKey(e) {
  if (!pick) return;
  if (e.key === 'Escape') {
    e.stopPropagation();
    if (pick.mode === 'text') {
      pick.mode = pick.prevMode || 'chord';
      render();
    } else closePick();
    return;
  }
  // Tasten für den angetippten Akkord bzw. Tab (nicht beim Tippen in einem Feld)
  if (pick.mode === 'text' || e.target.closest?.('input, textarea')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    e.stopPropagation();
    nudge(e.key === 'ArrowLeft' ? -1 : 1);
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && currentMark()) {
    e.preventDefault();
    e.stopPropagation();
    removeCurrent();
  }
}

/** Akkord bzw. Harp-Tab an der Stelle der Auswahl (je nach Umschalter) oder null. */
function currentMark() {
  if (!pick || pick.mode === 'text') return null;
  return pick.mode === 'harp' ? harpAt(editor.value, pick.src, pick.col) : chordAt(editor.value, pick.src, pick.col);
}

/** Text ändern, Auswahl bleibt offen; „Rückgängig“ führt zum Stand vor der ersten Änderung dieser Auswahl. */
function applyKeep(newText, msg) {
  if (newText === editor.value) return;
  pick.origin ??= editor.value;
  const before = pick.origin;
  pick.keep = true;
  setEditorText(newText, true);
  toast(msg, { action: t('common.undo'), onAction: () => { closePick(); setEditorText(before, true); } });
}

/**
 * ◀ ▶ bzw. Pfeiltasten: angetippten Akkord/Tab einen Buchstaben weiter – ohne einen nur die Einfügestelle.
 * Steht dort einer derselben Art, tauschen beide die Plätze. In einer Zeile ohne Text (Intro) darf es am
 * Rand weitergehen: dann kommt dort ein Leerzeichen dazu (neue Stelle).
 */
function nudge(d) {
  const len = lineText(pick.src).length;
  const cur = currentMark();
  const kind = pick.mode === 'harp' ? 'harp' : 'chord';
  let text = editor.value;
  let from = pick.col;
  let to = pick.col + d;
  if (cur && marksOnly(text, pick.src) && (to < 0 || to > len)) {
    text = padLine(text, pick.src, to < 0 ? 'start' : 'end');
    if (to < 0) [from, to] = [from + 1, 0];
  }
  to = Math.max(0, Math.min(lineText(pick.src, text).length, to));
  if (to === from) return;
  if (!cur) {
    pick.col = to;
    render();
    return;
  }
  pick.col = to;
  applyKeep(moveMarkAt(text, pick.src, from, kind, pick.src, to, { swap: true }), t('chord-tap.xX2Verschoben', { x: kind === 'harp' ? t('chord-tap.harp') : t('chord-tap.akkord'), x2: kind === 'harp' ? cur : names().show(cur) }));
}

function removeCurrent() {
  const cur = currentMark();
  if (!cur) return;
  if (pick.mode === 'harp') apply(removeHarpAt(editor.value, pick.src, pick.col), t('chord-tap.harpCurEntfernt', { cur }));
  else apply(removeChordAt(editor.value, pick.src, pick.col), t('chord-tap.akkordXEntfernt', { x: names().show(cur) }));
}

/** Ansicht wie in der Vorschau (transponiert) und zurück in den Text. */
function names() {
  const song = parseChordPro(editor.value);
  const opts = { transpose: state.current?.transpose || 0, accidentals: state.current?.accidentals || 'auto' };
  return { show: chordNamer(song, opts), write: chordWriter(song, opts) };
}

/** Index des Abschnitts, zu dem eine Zeile gehört (für „Akkorde wie …“). */
const chordSourceTarget = (line) => parseChordPro(editor.value).blocks.findIndex((b) => b.lines.some((l) => l.src === line));

/**
 * Akkord aus Tasten: Grundton (C … B) antippen, dann die Art (Dur, m, 7 …) – die Art setzt den Akkord.
 * @param {(name: string) => void} done  bekommt den fertigen Namen (wie angezeigt)
 */
function chordBuilder(done) {
  const box = document.createElement('div');
  box.className = 'cp-builder';
  let root = null;
  const roots = document.createElement('div');
  roots.className = 'cp-roots';
  const kinds = document.createElement('div');
  kinds.className = 'cp-kinds';
  const pretty = (n) => n.replace('#', '♯').replace(/(?<=^[A-G])b/, '♭');
  const kindButtons = QUALITIES.map((q) => {
    const b = Object.assign(document.createElement('button'), {
      type: 'button', className: 'cp-kind', textContent: q || t('chord-tap.major'), disabled: true,
    });
    b.onclick = () => root && done(root + q);
    return b;
  });
  for (const r of ROOTS) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cp-root', textContent: pretty(r) });
    b.onclick = () => {
      root = r;
      for (const x of roots.children) x.setAttribute('aria-pressed', String(x === b));
      for (const k of kindButtons) {
        k.disabled = false;
        k.textContent = pretty(r) + (k === kindButtons[0] ? '' : QUALITIES[kindButtons.indexOf(k)]);
      }
      kindButtons[0].focus();
    };
    roots.append(b);
  }
  kinds.append(...kindButtons);
  box.append(Object.assign(document.createElement('span'), { className: 'hint', textContent: t('chord-tap.builderHint') }), roots, kinds);
  return box;
}

function apply(newText, msg) {
  const before = editor.value;
  closePick();
  if (newText === before) return;
  setEditorText(newText, true);
  toast(msg, { action: t('common.undo'), onAction: () => setEditorText(before, true) });
}

function openPick(target, x, y) {
  closePick();
  const el = document.createElement('div');
  el.className = 'chord-pick';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', t('chord-tap.akkordSetzen'));
  document.body.append(el);
  pick = { ...target, col: Math.min(target.col, lineText(target.src).length), el };
  render();
  // PC: an der getippten Stelle; Handy (schmal): unten als Leiste (CSS)
  const r = el.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(x - 20, innerWidth - r.width - 8))}px`;
  el.style.top = `${y + 18 + r.height > innerHeight - 8 ? Math.max(8, y - r.height - 18) : y + 18}px`;
  addEventListener('pointerdown', onOutside, true);
  addEventListener('keydown', onKey, true);
  // Handy: Auswahl liegt unten – die angetippte Zeile darüber sichtbar halten
  const top = el.getBoundingClientRect().top;
  const lineBottom = pick.lineEl.getBoundingClientRect().bottom;
  if (lineBottom > top - 8) pick.scroller?.scrollBy({ top: lineBottom - top + 40 }); // sofort, nicht weich – sonst kurz verdeckt
  el.querySelector('.cp-chords button')?.focus({ preventScroll: true });
}

/** Umschalter oben in der Auswahl: Akkord, Mundharmonika-Tab (nur mit Schalter „Mundharmonika“) oder Text der Zeile. */
function modeSwitch() {
  const box = document.createElement('span');
  box.className = 'cp-mode';
  box.setAttribute('role', 'group');
  const modes = [['chord', t('chord-tap.akkord'), t('chord-tap.akkordSetzenOderAendern')]];
  if (harpToolsOn() || pick.mode === 'harp') modes.push(['harp', t('chord-tap.harp'), t('chord-tap.harpTabSetzenOder')]);
  modes.push(['text', t('chord-tap.text'), t('chord-tap.textDieserZeileAendern')]);
  for (const [m, label, title] of modes) {
    const b = Object.assign(document.createElement('button'), {
      type: 'button', textContent: label, title,
      onclick: () => {
        if (m === 'text' && pick.mode !== 'text') pick.prevMode = pick.mode;
        pick.mode = m;
        render();
      },
    });
    b.setAttribute('aria-pressed', String(pick.mode === m));
    box.append(b);
  }
  return box;
}

/** Oberste Zeile der Auswahl: Umschalter Akkord | Harp | ✎ Text und Schließen. */
function topRow() {
  const row = document.createElement('div');
  row.className = 'cp-top';
  const close = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-btn', textContent: '✕', title: t('abc-tap.schliessenEsc'), onclick: closePick });
  row.append(modeSwitch(), close);
  return row;
}

/** Pfeile in der Kopfzeile: verschieben den angetippten Akkord/Tab, sonst die Einfügestelle (im Intro auch über den Rand). */
function arrows(col, len, has, what, intro = false) {
  const btn = (label, title, d) => Object.assign(document.createElement('button'), { type: 'button', className: 'icon-btn', textContent: label, title, onclick: () => nudge(d) });
  const prev = btn('◀', has ? t('chord-tap.whatEinenBuchstabenNach', { what }) : t('chord-tap.einenBuchstabenNachLinks'), -1);
  const next = btn('▶', has ? t('chord-tap.whatEinenBuchstabenNach2', { what }) : t('chord-tap.einenBuchstabenNachRechts'), 1);
  prev.disabled = col === 0 && !(intro && has);
  next.disabled = col >= len && !(intro && has);
  if (intro && has) {
    prev.title = t('chord-tap.whatEineStelleNach', { what });
    next.title = t('chord-tap.whatEineStelleNach2', { what });
  }
  return [prev, next];
}

/** Text der Zeile ändern, neue Zeile darunter, Zeile löschen. */
function renderText() {
  const { src, el } = pick;
  removeCaret();
  const text = lineText(src);
  const btn = (label, cls, onclick, title = '') => Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label, title, onclick });
  const head = document.createElement('div');
  head.className = 'cp-head';
  const where = Object.assign(document.createElement('span'), { className: 'cp-where', textContent: pick.newLine ? t('chord-tap.neueZeileDarunter') : t('chord-tap.textDerZeileAkkorde') });
  head.append(where);

  const form = document.createElement('form');
  form.className = 'cp-custom cp-text';
  const input = Object.assign(document.createElement('input'), {
    value: pick.newLine ? '' : text, autocomplete: 'off', spellcheck: true,
    placeholder: pick.newLine ? t('chord-tap.textDerNeuenZeile') : '',
  });
  input.setAttribute('aria-label', pick.newLine ? t('chord-tap.neueZeile') : t('chord-tap.textDerZeile'));
  const ok = btn(pick.newLine ? t('toolbar.short.import') : t('common.uebernehmen'), 'primary', null);
  ok.type = 'submit';
  form.append(input, ok);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (pick.newLine) {
      if (!input.value.trim()) return input.focus();
      pick.newLine = false;
      pick.src++;
      pick.col = 0;
      pick.mode = 'chord';
      applyKeep(insertLine(editor.value, src + 1, input.value), t('chord-tap.zeileEingefuegt'));
      return;
    }
    if (!input.value.trim()) {
      apply(deleteLine(editor.value, src), t('chord-tap.zeileGeloescht'));
      return;
    }
    pick.mode = pick.prevMode || 'chord';
    if (input.value === text) return render();
    pick.col = mapColumn(text, input.value, pick.col); // die Auswahl wandert mit ihrem Buchstaben
    applyKeep(replaceLineText(editor.value, src, input.value), t('chord-tap.textGeaendert'));
  };

  const foot = document.createElement('div');
  foot.className = 'cp-foot';
  foot.append(
    btn(pick.newLine ? t('chord-tap.dieseZeileAendern') : t('chord-tap.neueZeileDarunter2'), 'link-btn', () => { pick.newLine = !pick.newLine; render(); }),
    btn(t('chord-tap.zeileLoeschen'), 'link-btn danger', () => apply(deleteLine(editor.value, src), t('chord-tap.zeileGeloescht'))),
  );
  el.replaceChildren(topRow(), head, form, foot);
  input.focus({ preventScroll: true });
  // Wort an der getippten Stelle markieren – gleich drübertippen
  if (!pick.newLine) {
    const col = Math.min(pick.col, text.length);
    let a = col;
    while (a > 0 && /\S/.test(text[a - 1])) a--;
    let b = col;
    while (b < text.length && /\S/.test(text[b])) b++;
    input.setSelectionRange(a, b);
  }
}

/** Auswahl für Mundharmonika-Tabs: Töne des Liedes, Kanal 1–10 blasen/ziehen, Bending, eigener Ton. */
function renderHarp() {
  const { src, el } = pick;
  const text = lineText(src);
  const col = Math.max(0, Math.min(pick.col, text.length));
  pick.col = col;
  placeCaret(pick.lineEl, col);
  const current = harpAt(editor.value, src, col);
  pick.sign ??= current?.startsWith('-') ? '-' : '';
  pick.bend ??= (current?.match(/'/g) || []).length;
  const btn = (label, cls, onclick, title = '') => Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label, title, onclick });
  const set = (h) => apply(setHarpAt(editor.value, src, col, h), t('chord-tap.harpHGesetzt', { h }));

  const head = document.createElement('div');
  head.className = 'cp-head';
  const where = document.createElement('span');
  where.className = 'cp-where';
  const [pre, mid, post = ''] = whereLabel(src, col, text, 'harp');
  where.append(pre, Object.assign(document.createElement('strong'), { textContent: mid }), post);
  head.append(where, ...arrows(col, text.length, current, 'Harp-Tab', marksOnly(editor.value, src)));

  // Töne, die im Lied schon vorkommen
  const used = document.createElement('div');
  used.className = 'cp-chords';
  for (const h of songHarps(editor.value)) {
    const b = btn(h, 'cp-chord cp-harp', () => set(h));
    if (current === h) b.setAttribute('aria-pressed', 'true');
    used.append(b);
  }

  // Blasen / Ziehen, Bending, Kanäle 1–10
  const kind = document.createElement('div');
  kind.className = 'cp-harp-kind';
  for (const [sign, label] of [['', t('chord-tap.blasen')], ['-', t('chord-tap.ziehen')]]) {
    const b = btn(label, '', () => { pick.sign = sign; render(); });
    b.setAttribute('aria-pressed', String(pick.sign === sign));
    kind.append(b);
  }
  kind.append(btn(t('chord-tap.bendingX', { x: pick.bend ? "'".repeat(pick.bend) : t('chord-tap.off') }), '', () => { pick.bend = (pick.bend + 1) % 4; render(); }, t('chord-tap.halbtonETieferZiehen')));
  const holes = document.createElement('div');
  holes.className = 'cp-chords cp-holes';
  for (let n = 1; n <= 10; n++) {
    const h = `${pick.sign}${n}${"'".repeat(pick.bend)}`;
    const b = btn(h, 'cp-chord cp-harp', () => set(h));
    if (current === h) b.setAttribute('aria-pressed', 'true');
    holes.append(b);
  }

  const foot = document.createElement('div');
  foot.className = 'cp-foot';
  const form = document.createElement('form');
  form.className = 'cp-custom';
  form.hidden = true;
  const input = Object.assign(document.createElement('input'), { placeholder: t('chord-tap.zB3Oder'), autocomplete: 'off', spellcheck: false, autocapitalize: 'off' });
  input.setAttribute('aria-label', t('chord-tap.harpTon'));
  const ok = btn(t('abc-tap.setzen'), 'primary', null);
  ok.type = 'submit';
  form.append(input, ok);
  form.onsubmit = (e) => {
    e.preventDefault();
    const h = input.value.trim();
    if (!isHarpTab(h)) {
      toast(t('chord-tap.hIstKeinHarp', { h }));
      input.focus();
      return;
    }
    set(h);
  };
  foot.append(btn(t('chord-tap.andererTon'), 'link-btn', () => {
    form.hidden = false;
    input.focus();
  }));
  if (current) foot.append(btn('entfernen', 'link-btn danger', removeCurrent, t('key.del')));
  el.replaceChildren(topRow(), head, ...(used.children.length ? [used] : []), kind, holes, foot, form);
}

function render() {
  if (pick.mode === 'text') return renderText();
  if (pick.mode === 'harp') return renderHarp();
  const { src, el } = pick;
  const text = lineText(src);
  const col = Math.max(0, Math.min(pick.col, text.length));
  pick.col = col;
  placeCaret(pick.lineEl, col);
  const { show, write } = names();
  const current = chordAt(editor.value, src, col);


  const btn = (label, cls, onclick, title = '') => Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: label, title, onclick });
  const head = document.createElement('div');
  head.className = 'cp-head';
  const where = document.createElement('span');
  where.className = 'cp-where';
  // Wort mit Markierung, wo der Akkord landet: „|sweet“, „dar|ling“ – im Intro „Stelle 3 von 8“
  const [pre, mid, post = ''] = whereLabel(src, col, text, 'chord');
  where.append(pre, Object.assign(document.createElement('strong'), { textContent: mid }), post);
  head.append(where, ...arrows(col, text.length, current, t('chord-tap.akkord'), marksOnly(editor.value, src)));

  // Akkorde des Liedes, danach (heller) Vorschläge aus der Tonart – so ist fast jeder Akkord ein Tipp
  const chords = document.createElement('div');
  chords.className = 'cp-chords';
  const setTo = (c) => apply(setChordAt(editor.value, src, col, c), t('chord-tap.akkordShowGesetzt', { show: show(c) }));
  const { used, suggested } = suggestChords(editor.value);
  for (const c of used) {
    const b = btn(show(c), 'cp-chord', () => setTo(c));
    if (current === c) b.setAttribute('aria-pressed', 'true');
    chords.append(b);
  }
  for (const c of suggested) chords.append(btn(show(c), 'cp-chord cp-suggest', () => setTo(c), t('chord-tap.suggestTitle')));

  const foot = document.createElement('div');
  foot.className = 'cp-foot';
  const form = document.createElement('form');
  form.className = 'cp-custom';
  form.hidden = true;
  const input = Object.assign(document.createElement('input'), {
    placeholder: t('chord-tap.zBEm7Oder'), autocomplete: 'off', spellcheck: false, autocapitalize: 'off',
  });
  input.setAttribute('aria-label', t('chord-tap.akkord'));
  const ok = btn(t('abc-tap.setzen'), 'primary', null);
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
    apply(setChordAt(editor.value, src, col, write(name)), t('chord-tap.akkordNameGesetzt', { name }));
  };
  // „anderer Akkord …“: aus Tasten zusammensetzen (erst Grundton, dann Art) – Tippen nur noch für Exoten
  const builder = chordBuilder((name) => apply(setChordAt(editor.value, src, col, write(name)), t('chord-tap.akkordNameGesetzt', { name })));
  builder.hidden = true;
  foot.append(btn(t('chord-tap.andererAkkord'), 'link-btn', () => {
    builder.hidden = false;
    form.hidden = false;
    builder.querySelector('button')?.focus();
  }));
  if (current) foot.append(btn('entfernen', 'link-btn danger', removeCurrent, t('key.del')));
  // Abschnitt noch ohne Akkorde, ein früherer derselben Art hat welche: alle auf einmal übernehmen
  const source = chordSource(editor.value, src);
  const copy = source && btn(t('chord-tap.chordsLike', { name: source.label || t(`chord-tap.kind.${['verse', 'chorus', 'bridge'].includes(source.kind) ? source.kind : 'none'}`) }), 'cp-copy', () => {
    const r = copyBlockChords(editor.value, source.from, chordSourceTarget(src));
    apply(r.text, t('chord-tap.chordsCopied', { count: r.count }));
  });
  el.replaceChildren(...[topRow(), head, chords, copy, foot, builder, form].filter(Boolean));
}
