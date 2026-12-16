// Das geöffnete Lied: öffnen, automatisch speichern, Vorschau, Transponieren und die Liedinfo
// (Titel, Capo, Takt … über dem Editor).

import { t } from '../i18n/index.js';
import { parseChordPro } from '../core/chordpro.js';
import { transposeChord } from '../core/chords.js';
import { getAllMeta, setMeta, getTags, setTags } from '../core/meta-edit.js';
import { originalCapo } from '../core/capo.js';
import { harpView, songHarpTabs } from '../core/harp-transpose.js';
import { renderSong, songKey } from '../render/song-view.js';
import { renderScores, stopAbc } from '../render/abc-view.js';
import { UndoHistory, changedRange } from '../core/undo-history.js';
import { prefs } from '../prefs.js';
import { diagramOptions, loadSettings } from '../settings/settings.js';
import { readOnly, repo, state } from './app-state.js';
import { $, $$, isMobile, toast } from './dom.js';

/** Schreibweise kurz (Knopf über der Vorschau). */
const ACC_SHORT = { auto: '♯/♭', sharp: '♯', flat: '♭' };
const ACC_NEXT = { auto: 'sharp', sharp: 'flat', flat: 'auto' };
const ACC_TITLE = { auto: t('play-mode.automatischMitOder'), sharp: t('play-mode.immerMit'), flat: t('play-mode.immerMit2') };

export const editor = $('#editor');
export const preview = $('#preview');

let saveTimer = null;

// ---------- Rückgängig / Wiederholen ----------
// Eigener Verlauf je Lied (solange die App offen ist): Der des Browsers kennt nur Getipptes und geht
// verloren, sobald der Akkord-Modus, die Liedinfo oder ein Knopf den Text ändert.

const histories = new Map(); // Lied-ID -> UndoHistory
let nextGroup; // Gruppe der nächsten Änderung: undefined = Tippen, null = eigener Schritt
let applyingHistory = false;

function history() {
  const id = state.current?.id;
  if (!id) return null;
  let h = histories.get(id);
  if (!h) histories.set(id, (h = new UndoHistory(editor.value)));
  return h;
}

/** Getipptes: Schreiben bzw. Löschen am Stück wird ein Schritt; Einfügen, Ziehen u. Ä. je ein eigener. */
function typingGroup(e) {
  const tv = e.inputType || '';
  if (/^insert(Text|CompositionText|ReplacementText)$/.test(tv)) return 'type';
  if (/^delete(Content|Word|SoftLine|HardLine)/.test(tv)) return 'delete';
  return null;
}

function updateUndoButtons() {
  const h = state.current && !readOnly ? history() : null;
  $('#btn-undo').disabled = !h?.canUndo;
  $('#btn-redo').disabled = !h?.canRedo;
}

function stepHistory(dir) {
  if (!state.current || readOnly) return;
  const h = history();
  const before = editor.value;
  const text = dir < 0 ? h.undo() : h.redo();
  if (text === null) return;
  applyingHistory = true;
  editor.value = text;
  const { start, end } = changedRange(before, text);
  editor.setSelectionRange(start, end); // Wiederhergestelltes markiert, sonst Cursor an der Stelle
  editor.dispatchEvent(new Event('input'));
  applyingHistory = false;
  updateUndoButtons();
}

/** Letzte Änderung am Liedtext zurücknehmen (Strg+Z, Knopf ↶). */
export const undoEdit = () => stepHistory(-1);

/** Zurückgenommene Änderung wiederherstellen (Strg+Y bzw. Strg+Umschalt+Z, Knopf ↷). */
export const redoEdit = () => stepHistory(1);

/** Die nächste Änderung im Editor wird ein eigener Schritt im Verlauf (Bausteine). */
export function separateNextEdit() {
  nextGroup = null;
}

$('#btn-undo').onclick = undoEdit;
$('#btn-redo').onclick = redoEdit;
// Rückgängig aus dem Kontextmenü bzw. der Handy-Tastatur: auch über den eigenen Verlauf
editor.addEventListener('beforeinput', (e) => {
  if (e.inputType !== 'historyUndo' && e.inputType !== 'historyRedo') return;
  e.preventDefault();
  stepHistory(e.inputType === 'historyUndo' ? -1 : 1);
});

/** Anzeige rechts über dem Editor (Punkt an der Diskette): „Ungespeichert …“, „Gespeichert“, Fehler. */
export function setStatus(text, kind = '') {
  const box = $('#save-status');
  box.textContent = text;
  box.dataset.state = kind;
  $('#btn-save').title = `${text ? `${text} – ` : ''}${t('editor.speichernStrgS')}`;
}

/** Sofort speichern (Diskette, Strg+S); ist schon alles gespeichert, wird das kurz bestätigt. */
export async function saveNow() {
  if (!state.current) return;
  if (!saveTimer) setStatus(t('song.gespeichert'), 'saved');
  await flushSave();
}
$('#btn-save').onclick = () => saveNow();

/** Gibt es Tipp-Änderungen, die noch nicht gespeichert sind? */
export const isDirty = () => Boolean(saveTimer);

// ---------- Vorschau und Bedienelemente ----------

/** Vorschau, Tonart-Anzeige und Liedinfo aus dem Editor-Text neu zeichnen. */
export function renderPreview() {
  const current = state.current;
  if (!current) {
    preview.replaceChildren(Object.assign(document.createElement('p'), { className: 'empty', textContent: t('song.keinLiedAusgewaehlt') }));
    fillMeta();
    return;
  }
  const song = parseChordPro(editor.value);
  const harp = harpView(song, current.transpose, prefs.get('harpPlayAs')[current.id]);
  const diagrams = diagramOptions(loadSettings(), prefs.get('chordFilterChords'));
  const opts = { transpose: current.transpose, accidentals: current.accidentals, harp, expandChorus: true, arrange: true, diagrams };
  preview.replaceChildren(renderSong(song, opts));
  showHarpChip(harp);
  renderScores(preview); // Noten ({start_of_abc}) – lädt abcjs nur, wenn es welche gibt
  if (current.note) preview.prepend(Object.assign(document.createElement('div'), { className: 'song-note', textContent: current.note }));
  const k = songKey(song, opts);
  dispatchEvent(new Event('previewrendered')); // z. B. Akkord-Ansicht am Handy (chord-tap.js) zieht nach
  fillMeta();
  const keyEl = $('#key-value');
  keyEl.textContent = k ? k.key : '–';
  keyEl.classList.toggle('guessed', Boolean(k?.guessed));
  const capo = Number(song.meta.capo) || 0;
  keyEl.parentElement.title = (k?.guessed
    ? t('song.tonartGeschaetztAusDem')
    : t('song.tonartTranspositionWirdMit')) +
    (k && capo > 0 ? t('song.griffeInKeyKlingt', { key: k.key, capo, transposeChord: transposeChord(k.key, capo) }) : '');
}

/**
 * „Harp C“ in der Leiste über der Vorschau und Feld „Harp“ in der Liedinfo (öffnen beide die Harp-Hilfe,
 * ui/harp-help.js) – nur bei Liedern mit Tabs.
 */
function showHarpChip(harp) {
  const chip = $('#harp-chip');
  chip.hidden = !harp;
  $('#meta-harp-field').hidden = !harp;
  if (!harp) return;
  const btn = $('#btn-harp-help');
  btn.textContent = t('song.harpHarpX', { harp: harp.harp, x: harp.map ? t('song.rewritten') : '' });
  chip.textContent = t('song.harpChip', { harp: harp.harp });
  chip.classList.toggle('changed', Boolean(harp.map));
  chip.title = harp.map
    ? t('song.tabsUmgeschriebenFuerDie', { harp: harp.harp })
    : t('song.dieTabsPassenZur', { harp: harp.harp });
}

/** Hat das geöffnete Lied Mundharmonika-Tabs? (für Menüs) */
export const songHasHarp = () => songHarpTabs(parseChordPro(editor.value)).length > 0;

/** Knöpfe passend zum geöffneten Lied (Transposition, Schreibweise, gesperrt ohne Lied). */
export function updateControls() {
  const current = state.current;
  editor.disabled = !current;
  editor.readOnly = readOnly; // Abo: lesen, markieren, kopieren – aber nicht ändern
  for (const b of $$('#tr-up, #tr-down, #acc-btn, #btn-play, #btn-save, .snippets button[data-snippet]')) b.disabled = !current;
  if (readOnly) for (const b of $$('.snippets button[data-snippet]')) b.disabled = true;
  $('#btn-undo').hidden = $('#btn-redo').hidden = readOnly;
  updateUndoButtons();
  const tv = current?.transpose || 0;
  const out = $('#tr-value');
  out.textContent = (tv > 0 ? '+' : '') + tv;
  out.classList.toggle('changed', tv !== 0);
  const acc = current?.accidentals || 'auto';
  // Schreibweise erst zeigen, wenn transponiert wird oder eine gewählt ist (sonst über Rechtsklick)
  $('#acc-value').textContent = ACC_SHORT[acc];
  $('#acc-btn').title = t('song.akkordeXTippenZum', { x: ACC_TITLE[acc] });
  $('#acc-btn').setAttribute('aria-pressed', String(acc !== 'auto'));
  $('#acc-field').hidden = tv === 0 && acc === 'auto';
  $('#acc-field').classList.toggle('acc-auto', acc === 'auto');
}

// ---------- Öffnen und Speichern ----------

/** Lied öffnen (id leer = keins). Speichert vorher Ungespeichertes. */
export async function openSong(id) {
  await flushSave();
  state.current = id ? await repo.get(id) : null;
  editor.value = state.current?.chordpro ?? '';
  history()?.record(editor.value); // anderswo geändert (z. B. anderes Gerät): ein Schritt im Verlauf
  if (state.current) prefs.set('lastSong', state.current.id);
  setStatus('');
  updateControls();
  renderPreview();
  stopAbc(); // Melodie des vorigen Liedes nicht weiterspielen
  dispatchEvent(new CustomEvent('songopened', { detail: state.current?.id || null }));
}

/** Getipptes sofort speichern (sonst geschieht das 0,5 s nach der letzten Taste). */
export async function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!state.current) return;
  try {
    state.current = await repo.update(state.current.id, { chordpro: editor.value });
    setStatus(t('song.gespeichert'), 'saved');
  } catch (err) {
    setStatus(t('song.fehlerBeimSpeichern'), 'error');
    console.error(err);
  }
}

editor.addEventListener('input', (e) => {
  if (!applyingHistory) history()?.record(editor.value, { group: nextGroup === undefined ? typingGroup(e) : nextGroup });
  nextGroup = undefined;
  updateUndoButtons();
  renderPreview();
  setStatus(t('song.ungespeichert'), 'dirty');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 500);
});
editor.addEventListener('blur', flushSave);
addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => document.hidden && flushSave());

/** Ansicht des Liedes ändern und speichern (transpose, accidentals). */
export async function setViewOption(changes) {
  if (!state.current) return;
  await flushSave();
  state.current = await repo.update(state.current.id, changes);
  updateControls();
  renderPreview();
}

// Griffbilder werden gezeichnet (nicht per CSS): bei geänderten Griffbild-Einstellungen bzw. eigenen
// Griffen („Kann ich“, „Was kann ich spielen?“) neu zeichnen
let diagramKey = '';
const diagramState = () => {
  const s = loadSettings();
  return `${s.instrument}|${s.leftHanded}|${s.hideKnownDiagrams}|${s.hideKnownDiagrams ? prefs.get('chordFilterChords') : ''}`;
};
diagramKey = diagramState();
for (const ev of ['settingschange', 'knownchordschange']) {
  addEventListener(ev, () => {
    const now = diagramState();
    if (now === diagramKey) return;
    diagramKey = now;
    renderPreview();
  });
}

$('#tr-up').onclick = () => setViewOption({ transpose: state.current.transpose + 1 });
$('#tr-down').onclick = () => setViewOption({ transpose: state.current.transpose - 1 });
// Schreibweise: ein Knopf, jeder Tipp wechselt (automatisch → ♯ → ♭), wie im Spielmodus
$('#acc-btn').onclick = () => setViewOption({ accidentals: ACC_NEXT[state.current?.accidentals || 'auto'] });

// Änderungen von anderen Geräten (Abgleich)
repo.addEventListener('remote-change', async (e) => {
  const current = state.current;
  if (!current) return openSong((await repo.list())[0]?.id);
  if (!e.detail.includes(current.id) || saveTimer) return; // hier wird gerade getippt – die eigene Fassung ist neuer
  const fresh = await repo.get(current.id);
  if (!fresh) {
    toast(t('song.xWurdeAufEinem', { x: current.title || t('list.untitled') }));
    return openSong((await repo.list())[0]?.id);
  }
  state.current = fresh;
  if (editor.value !== fresh.chordpro) {
    const { selectionStart: a, selectionEnd: b } = editor;
    editor.value = fresh.chordpro;
    editor.setSelectionRange(a, b);
    history()?.record(fresh.chordpro);
  }
  updateControls();
  renderPreview();
});

// ---------- Liedinfo (Titel, Capo, Takt …) ----------
// Die Felder schreiben direkt in den ChordPro-Text ({title: …}, {capo: …}); Notiz ist ein eigenes Feld.

const metaBox = $('#song-meta');
const metaInputs = $$('[data-meta]', metaBox);
// Am Handy eigener, standardmäßig eingeklappter Zustand – sonst bleibt vom Editor kaum etwas
const metaPref = () => (isMobile() ? 'songMetaOpenMobile' : 'songMetaOpen');
metaBox.open = prefs.get(metaPref());
metaBox.addEventListener('toggle', () => prefs.set(metaPref(), metaBox.open));

function fillMeta() {
  const current = state.current;
  const m = getAllMeta(editor.value);
  for (const input of metaInputs) {
    input.disabled = !current || readOnly;
    if (input === document.activeElement) continue;
    const v = m[input.dataset.meta];
    if (input.tagName === 'SELECT' && v && ![...input.options].some((o) => o.value === v)) input.add(new Option(v, v));
    input.value = v;
  }
  const tagsInput = $('#meta-tags');
  const noteInput = $('#meta-note');
  tagsInput.disabled = !current || readOnly;
  noteInput.disabled = !current; // eigene Notiz geht auch im Abo (bleibt auf diesem Gerät)
  if (tagsInput !== document.activeElement) tagsInput.value = getTags(editor.value).join(', ');
  if (noteInput !== document.activeElement) noteInput.value = current?.note || '';
  const capo = Number(m.capo) || 0;
  $('#meta-summary').textContent = [
    m.number && t('list.number.title', { number: m.number }), m.key && t('song.keyChip', { key: m.key }), capo > 0 && t('capo-help.capoCapo', { capo }), m.time && t('song.timeChip', { time: m.time }), m.tempo && `${m.tempo} bpm`, m.duration && (m.duration.includes(':') ? `${m.duration} min` : `${m.duration} s`),
    m.columns === '2' && 'zweispaltig', m.columns === '1' && 'einspaltig',
  ].filter(Boolean).join(' · ');
  // „Erweitert“ eingeklappt: zeigen, was darin gesetzt ist
  $('#meta-more-summary').textContent = [
    m.number && `Nr. ${m.number}`, m.columns === '2' && 'zweispaltig', m.columns === '1' && 'einspaltig',
    m.year && t('song.yearChip', { year: m.year }), m.order && t('song.orderChip', { order: m.order }), m.link && t('song.link'), m.copyright && '©',
  ].filter(Boolean).join(' · ');
  // verschobener Capo: der ursprüngliche bleibt sichtbar („Capo 5 · ursprünglich Capo 2“)
  const orig = originalCapo(editor.value);
  const capoText = capo > 0 ? t('capo-help.capoCapo', { capo }) : t('capo-help.ohneCapo');
  const origText = orig !== null && orig !== capo
    ? t('capo-help.urspruenglich', { capo: orig ? t('capo-help.capoCapo', { capo: orig }) : t('capo-help.ohneCapo') })
    : '';
  const capoChip = $('#capo-chip');
  capoChip.hidden = !(capo > 0) && !origText;
  capoChip.textContent = [capoText, origText].filter(Boolean).join(' · ');
  capoChip.title = (capo > 0 ? t('capo-help.chipTitle', { capo }) : t('capo-help.capoHilfe'));
  const capoBtn = $('#btn-capo-help');
  capoBtn.textContent = [capoText, origText].filter(Boolean).join(' · ');
  capoBtn.disabled = !current;
  const timeChip = $('#time-chip');
  timeChip.dataset.tempo = m.tempo || '';
  timeChip.dataset.time = m.time || '';
  const timeText = [m.time, m.tempo && `♩ ${m.tempo}`].filter(Boolean).join(' · ');
  $('#time-field').hidden = !timeText;
  timeChip.textContent = timeText;
  timeChip.title = [m.time && t('song.timeChip', { time: m.time }), m.tempo && t('song.tempoTempoSchlaegeMinute', { tempo: m.tempo })].filter(Boolean).join(', ');
}

/**
 * Text im Editor ersetzen, als hätte man getippt (Vorschau, Speichern, Rückgängig).
 * @param {string} text
 * @param {boolean} [keepCursor]
 * @param {string|null} [group]  gleiche Gruppe kurz hintereinander = ein Schritt im Verlauf (z. B. Titel tippen)
 */
export function setEditorText(text, keepCursor = true, group = null) {
  const { selectionStart: a, selectionEnd: b, value: before } = editor;
  nextGroup = group;
  editor.value = text;
  if (keepCursor) {
    const shift = editor.value.length - before.length; // Cursor ungefähr halten
    editor.setSelectionRange(Math.max(0, a + shift), Math.max(0, b + shift));
  }
  editor.dispatchEvent(new Event('input'));
}

for (const input of metaInputs) {
  input.addEventListener('input', () => {
    if (state.current) setEditorText(setMeta(editor.value, input.dataset.meta, input.value), true, `meta:${input.dataset.meta}`);
  });
}

// Tags: beim Verlassen des Feldes bzw. Enter übernehmen (Komma ist Trennzeichen)
$('#meta-tags').addEventListener('change', (e) => {
  if (state.current) setEditorText(setTags(editor.value, e.target.value.split(',')), false);
});
$('#meta-tags').addEventListener('keydown', (e) => e.key === 'Enter' && e.target.blur());

// Notiz: eigenes Feld am Lied (wird mit abgeglichen, aber nicht gedruckt)
let noteTimer;
$('#meta-note').addEventListener('input', (e) => {
  if (!state.current) return;
  const id = state.current.id;
  const note = e.target.value;
  setStatus(t('song.ungespeichert'), 'dirty');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(async () => {
    const rec = await repo.update(id, { note });
    if (state.current?.id === id) {
      state.current = { ...state.current, note: rec.note, updatedAt: rec.updatedAt };
      renderPreview();
    }
    setStatus(t('song.gespeichert'), 'saved');
  }, 500);
});
