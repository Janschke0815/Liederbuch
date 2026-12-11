// „Noten prüfen“: nach dem Lesen eines Notenblatts das Bild mit den erkannten Notenzeilen und Noten
// zeigen. Man wählt, welche Notenzeilen die Melodie sind (Schlüssel antippen), und ändert einzelne
// Noten (Tonhöhe, Länge, Punkt, Vorzeichen, Pause, löschen, einfügen, Taktstrich). Das Ergebnis
// steht sofort als Noten darunter (ABC, wie im Lied) und wird mit „Übernehmen“ ins Lied gesetzt.

import { t } from '../i18n/index.js';
import { abcSection } from '../core/abc-import.js';
import { parseChordPro } from '../core/chordpro.js';
import { clefShift, toAbc, topAt } from '../formats/omr.js';
import { renderScores } from '../render/abc-view.js';
import { renderSong } from '../render/song-view.js';
import { applySettings, loadSettings } from '../settings/settings.js';
import { $, closeOnBackdrop } from './dom.js';
import { findShortcut, SHORTCUTS } from './shortcuts.js';

const dlg = $('#omr-dialog');
const view = $('#omr-canvas');
let sheet = null; // {canvas, staves}
let sel = null; // {staff, index}
let zoom = 1;
let opts = {};

const LEN_NAMES = { 8: t('omr-review.ganze'), 4: t('omr-review.halbe'), 2: t('omr-review.viertel'), 1: t('omr-review.achtel'), 0.5: t('omr-review.sechzehntel') };
const NOTE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', t('note.B')];
const CLEFS = [['treble', t('omr-review.violinschluessel')], ['alto', t('omr-review.altschluessel')], ['bass', t('omr-review.bassschluessel')]];

/** Mehrstimmiger Satz: je Stimme ein Knopf (an/aus in allen Systemen) und ihr Schlüssel. */
function renderVoices() {
  const box = $('#omr-voices');
  const voices = [...new Set(sheet.staves.map((st) => st.voice ?? 0))].sort((a, b) => a - b);
  box.hidden = voices.length < 2;
  if (box.hidden) return;
  const items = voices.map((v) => {
    const own = sheet.staves.filter((st) => (st.voice ?? 0) === v);
    const wrap = document.createElement('span');
    wrap.className = 'omr-voice';
    const btn = Object.assign(document.createElement('button'), { type: 'button', textContent: t('omr-review.stimmeX', { x: v + 1 }), title: t('omr-review.inAllenSystemenUebernehmen') });
    const on = own.every((st) => st.melody);
    btn.setAttribute('aria-pressed', String(on));
    btn.onclick = () => {
      for (const st of own) st.melody = !on;
      if (sel && !sel.staff.melody) sel = null;
      update();
    };
    const pick = document.createElement('select');
    pick.setAttribute('aria-label', t('omr-review.clefVoice', { x: v + 1 }));
    for (const [value, label] of CLEFS) pick.append(new Option(label, value, false, own[0].clef === value));
    pick.onchange = () => {
      for (const st of own) st.clef = pick.value;
      update();
    };
    wrap.append(btn, pick);
    return wrap;
  });
  box.replaceChildren(Object.assign(document.createElement('strong'), { textContent: 'Stimmen:' }), ...items);
}

/** Unterste Linie eines Systems an der Stelle x. */
const bottomAt = (st, x) => topAt(st, x) + 4 * st.s;
/** y-Lage einer Stufe (0 = unterste Linie). */
const stepY = (st, x, step) => bottomAt(st, x) - (step * st.s) / 2;

/** Gewählte Melodie-Zeilen in Lesereihenfolge. */
const melodyStaves = () => sheet.staves.filter((st) => st.melody && st.symbols?.length);

/** ABC aus den gewählten Notenzeilen. */
function currentAbc() {
  const staves = melodyStaves();
  if (!staves.length) return '';
  return toAbc(staves, opts);
}

/** Zeichnen: Bild, Notenzeilen (blau = Melodie), Noten der Melodie, Auswahl. */
function draw() {
  const { canvas, staves } = sheet;
  const box = view.parentElement;
  const fit = Math.min(1, (box.clientWidth || 800) / canvas.width);
  const k = fit * zoom;
  view.width = Math.round(canvas.width * k);
  view.height = Math.round(canvas.height * k);
  const ctx = view.getContext('2d');
  ctx.drawImage(canvas, 0, 0, view.width, view.height);
  ctx.save();
  ctx.scale(k, k);
  for (const st of staves) {
    ctx.strokeStyle = st.melody ? 'rgba(30, 90, 220, .9)' : 'rgba(120, 120, 120, .5)';
    ctx.lineWidth = (st.melody ? 3 : 1.5) / k;
    ctx.beginPath();
    for (let x = st.left; x <= st.right; x += 8) ctx.lineTo(x, topAt(st, x) - st.s * 0.6);
    for (let x = st.right; x >= st.left; x -= 8) ctx.lineTo(x, bottomAt(st, x) + st.s * 0.6);
    ctx.closePath();
    ctx.stroke();
    if (!st.melody) continue;
    st.symbols.forEach((sym, i) => {
      const chosen = sel && sel.staff === st && sel.index === i;
      ctx.lineWidth = (chosen ? 3 : 1.5) / k;
      if (sym.kind === 'bar') {
        ctx.strokeStyle = chosen ? '#e07000' : 'rgba(30, 90, 220, .8)';
        ctx.beginPath();
        ctx.moveTo(sym.x, topAt(st, sym.x) - st.s);
        ctx.lineTo(sym.x, bottomAt(st, sym.x) + st.s);
        ctx.stroke();
        return;
      }
      const y = sym.kind === 'note' ? stepY(st, sym.x, sym.step) : topAt(st, sym.x) + 2 * st.s;
      ctx.strokeStyle = chosen ? '#e07000' : sym.kind === 'note' ? 'rgba(210, 30, 30, .9)' : 'rgba(20, 150, 60, .9)';
      ctx.strokeRect(sym.x - st.s * 0.7, y - st.s * 0.55, st.s * 1.4, st.s * 1.1);
      // Länge klein darunter
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = `${Math.round(st.s * 0.9)}px sans-serif`;
      ctx.textAlign = 'center';
      const label = (sym.acc ? { '^': '♯', _: '♭', '=': '♮' }[sym.acc] : '') + lenLabel(sym.len);
      ctx.fillText(label, sym.x, bottomAt(st, sym.x) + st.s * 2.2);
    });
  }
  ctx.restore();
}

function lenLabel(len) {
  const dotted = !LEN_NAMES[len] && LEN_NAMES[len / 1.5];
  const base = dotted ? len / 1.5 : len;
  return ({ 8: '1', 4: '½', 2: '¼', 1: '⅛', 0.5: '1/16' }[base] || String(len)) + (dotted ? '.' : '');
}

/** Text zur Auswahl („a', Viertel“) und Ergebnis neu zeichnen. */
let previewTimer = 0;
function update() {
  draw();
  renderVoices();
  const sym = sel && sel.staff.symbols[sel.index];
  if (!sym) $('#omr-sel').textContent = '';
  else if (sym.kind === 'bar') $('#omr-sel').textContent = t('omr-review.taktstrich');
  else {
    const base = LEN_NAMES[sym.len] || t('omr-review.xPunktiert', { x: LEN_NAMES[sym.len / 1.5] || sym.len });
    const name = sym.kind === 'rest' ? t('omr.pause') : `${NOTE_NAMES[(((2 + sym.step + clefShift(sel.staff.clef)) % 7) + 7) % 7]}${{ '^': t('note.sharp'), _: t('note.flat'), '=': t('omr-review.aufgeloest') }[sym.acc] || ''}`;
    $('#omr-sel').textContent = `${name}, ${base}`;
  }
  clearTimeout(previewTimer);
  previewTimer = setTimeout(showResult, 250);
}

async function showResult() {
  const abc = currentAbc();
  $('#omr-abc').textContent = abc || t('omr-review.keineNotenzeileAlsMelodie');
  const box = $('#omr-preview');
  if (!abc) {
    box.replaceChildren();
    return;
  }
  applySettings(box, { ...loadSettings(), showAbc: true });
  box.replaceChildren(renderSong(parseChordPro(abcSection(abc))).querySelector('.song-body'));
  await renderScores(box, { follow: false }).catch((err) => console.warn('Noten-Vorschau:', err));
}

/** Antippen: Schlüssel -> Zeile als Melodie an/aus; sonst nächstes Zeichen der Melodie wählen. */
view.addEventListener('click', (e) => {
  const r = view.getBoundingClientRect();
  const k = view.width / sheet.canvas.width;
  const x = ((e.clientX - r.left) * (view.width / r.width)) / k;
  const y = ((e.clientY - r.top) * (view.height / r.height)) / k;
  const st = sheet.staves.find((s) => y > topAt(s, x) - s.s * 2.5 && y < bottomAt(s, x) + s.s * 2.5 && x > s.left - s.s && x < s.right + s.s);
  if (!st) return;
  if (x < st.left + st.s * 3) {
    st.melody = !st.melody;
    if (sel?.staff === st) sel = null;
    update();
    return;
  }
  if (!st.melody) return;
  let best = -1;
  let dist = Infinity;
  st.symbols.forEach((sym, i) => {
    const sy = sym.kind === 'note' ? stepY(st, sym.x, sym.step) : y;
    const d = Math.hypot(sym.x - x, (sy - y) * 0.5);
    if (d < dist) [best, dist] = [i, d];
  });
  sel = best >= 0 && dist < st.s * 2.5 ? { staff: st, index: best } : null;
  update();
});

/** Änderung an der gewählten Note. */
function act(id) {
  if (id === 'zoomIn' || id === 'zoomOut') {
    zoom = Math.max(0.5, Math.min(4, zoom * (id === 'zoomIn' ? 1.4 : 1 / 1.4)));
    draw();
    return;
  }
  const mel = melodyStaves();
  if (!sel) {
    // ohne Auswahl: ← / → wählt die erste Note
    if ((id === 'next' || id === 'prev') && mel.length) sel = { staff: mel[0], index: 0 };
    update();
    return;
  }
  const list = sel.staff.symbols;
  const sym = list[sel.index];
  const st = sel.staff;
  if (id === 'next' || id === 'prev') {
    const d = id === 'next' ? 1 : -1;
    let i = sel.index + d;
    let si = mel.indexOf(st);
    while (si >= 0 && si < mel.length && (i < 0 || i >= mel[si].symbols.length)) {
      si += d;
      if (si < 0 || si >= mel.length) return;
      i = d > 0 ? 0 : mel[si].symbols.length - 1;
    }
    sel = { staff: mel[si], index: i };
  } else if (id === 'delete') {
    list.splice(sel.index, 1);
    sel = list.length ? { staff: st, index: Math.min(sel.index, list.length - 1) } : null;
  } else if (id === 'insert') {
    const next = list[sel.index + 1];
    const x = next ? (sym.x + next.x) / 2 : sym.x + st.s * 1.5;
    list.splice(sel.index + 1, 0, { kind: 'note', x, step: sym.step ?? 4, len: sym.len ?? 2, acc: '' });
    sel = { staff: st, index: sel.index + 1 };
  } else if (id === 'bar') {
    const next = list[sel.index + 1];
    list.splice(sel.index + 1, 0, { kind: 'bar', x: next ? (sym.x + next.x) / 2 : sym.x + st.s, repeat: '' });
  } else if (sym.kind === 'bar') {
    return;
  } else if (id === 'up' || id === 'down') {
    if (sym.kind === 'note') sym.step += id === 'up' ? 1 : -1;
  } else if (id.startsWith('len')) {
    sym.len = Number(id.slice(3));
  } else if (id === 'dot') {
    sym.len = LEN_NAMES[sym.len] ? sym.len * 1.5 : sym.len / 1.5;
  } else if (id === 'sharp' || id === 'flat' || id === 'natural') {
    const acc = { sharp: '^', flat: '_', natural: '=' }[id];
    if (sym.kind === 'note') sym.acc = sym.acc === acc ? '' : acc;
  } else if (id === 'rest') {
    sym.kind = sym.kind === 'rest' ? 'note' : 'rest';
    sym.step ??= 4;
    sym.acc = '';
  }
  update();
}

for (const b of dlg.querySelectorAll('[data-omr]')) b.onclick = () => act(b.dataset.omr);

dlg.addEventListener('keydown', (e) => {
  if (e.target.closest('summary, textarea, input')) return;
  const s = findShortcut(e, SHORTCUTS.omr);
  if (!s) return;
  e.preventDefault();
  act(s.id);
});

new ResizeObserver(() => sheet && dlg.open && draw()).observe(view.parentElement);
closeOnBackdrop('#omr-dialog');

/**
 * Erkannte Notenblatt-Seite prüfen lassen. Liefert die gewählten (und geänderten) Notenzeilen der Melodie
 * oder null, wenn ohne Noten weitergemacht wird.
 * @param {{canvas: HTMLCanvasElement, staves: object[]}} page  aus scan-import.js readSheet
 * @param {{minor?: boolean, label?: string}} [options]  Moll-Tonart; Text neben dem Titel (z. B. „Seite 1 von 2“)
 * @returns {Promise<object[]|null>}
 */
export function reviewSheet(page, options = {}) {
  sheet = page;
  opts = { minor: options.minor };
  sel = null;
  zoom = 1;
  $('#omr-page').textContent = options.label || '';
  $('#omr-keys').textContent = t('omr-review.tastenX', { x: SHORTCUTS.omr.filter((s) => s.show).map((s) => `${s.show} ${s.label}`).join(' · ') });
  dlg.returnValue = '';
  dlg.showModal();
  update();
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok' ? melodyStaves() : null), { once: true });
  });
}
