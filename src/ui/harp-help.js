// Harp-Hilfe: Mundharmonika-Tabs auf einer Harp in anderer Tonart spielen (core/harp-transpose.js).
// Weg A: gleiche Tabs, das Lied wird transponiert. Weg B: gleiche Tonart, die Tabs werden für die
// eigene Harp umgeschrieben – nur in der Ansicht (pro Lied auf diesem Gerät), auf Wunsch in den Text.

import { t } from '../i18n/index.js';
import { parseChordPro } from '../core/chordpro.js';
import { setMeta } from '../core/meta-edit.js';
import {
  HARP_KEYS, harpChoice, harpKeyName, parseHarpKey, rewriteHarpText, songHarp,
} from '../core/harp-transpose.js';
import { moveCapo, moveCapoInText } from '../core/capo.js';
import { songKey } from '../render/song-view.js';
import { prefs } from '../prefs.js';
import { readOnly, state } from './app-state.js';
import { $, closeOnBackdrop, el, toast } from './dom.js';
import { editor, renderPreview, setEditorText, setViewOption } from './song.js';

const dialog = $('#harp-help-dialog');
const fromSel = $('#hh-from');
const toSel = $('#hh-to');

const playAsOf = (id) => prefs.get('harpPlayAs')[id] || '';
const myHarps = () => prefs.get('myHarps').filter((n) => parseHarpKey(n) >= 0);
const cost = (r) => (r.ok ? r.missing * 100 + r.bends * 3 + r.overs * 5 : Infinity);

/** Weg B als Kurztext: „alles ohne Bending“, „2 Bendings, 1 Ton fehlt“. */
function describe(r) {
  if (!r.ok) return t('harp-help.nurFuer10Kanal');
  const parts = [];
  if (r.missing) parts.push(`${r.missing} ${r.missing === 1 ? t('harp-from-notes.tonFehlt') : t('harp-from-notes.toeneFehlen')}`);
  if (r.bends) parts.push(t('harp-from-notes.bendsBendingX', { bends: r.bends, x: r.bends === 1 ? '' : 's' }));
  if (r.overs) parts.push(t('harp-from-notes.oversOverblowX', { overs: r.overs, x: r.overs === 1 ? '' : 's' }));
  return parts.join(', ') || t('harp-from-notes.allesOhneBending');
}

/** Eigene Harp für ein Lied merken (leer = Tabs wie geschrieben). */
function setPlayAs(id, name) {
  const map = prefs.get('harpPlayAs');
  if (name) map[id] = name;
  else delete map[id];
  prefs.set('harpPlayAs', map);
}

/** Geschätzte Harp beim ersten Anwenden als {meta: harp} in den Text schreiben – dann bleibt sie fest. */
function fixWrittenHarp(song) {
  const h = songHarp(song, state.current.transpose);
  if (h?.guessed && !readOnly) setEditorText(setMeta(editor.value, 'harp', harpKeyName(h.written)), false);
}

function option(title, detail, score, onclick, { current = false, good = false, disabled = false } = {}) {
  const b = el('button', { type: 'button', disabled, onclick },
    el('span', { className: 'capo-pos', textContent: title }),
    el('span', { className: 'capo-chords', textContent: detail }),
    el('span', { className: `capo-score${good ? ' hh-ok' : ''}`, textContent: score + (current ? t('capo-help.jetzt') : '') }));
  if (current) b.classList.add('current');
  return el('li', {}, b);
}

function fillOptions() {
  const cur = state.current;
  const song = parseChordPro(editor.value);
  const tv = cur.transpose || 0;
  const to = Number(toSel.value);
  const c = harpChoice(song, tv, to);
  const playAs = parseHarpKey(playAsOf(cur.id));
  const name = harpKeyName(to);
  const items = [];
  $('#hh-write').hidden = true;
  if (to === c.from) {
    items.push(playAs >= 0
      ? option('Original-Tabs', t('harp-help.tabsWieGeschriebenFuer', { name }), t('harp-help.zurueck'), () => {
        setPlayAs(cur.id, '');
        dialog.close();
        renderPreview();
      })
      : el('li', { className: 'hh-note', textContent: t('harp-help.dieTabsPassenZur', { name }) }));
  } else {
    const keyNow = songKey(song, { transpose: tv, accidentals: cur.accidentals })?.key;
    const keyThen = songKey(song, { transpose: tv + c.shift, accidentals: cur.accidentals })?.key;
    const steps = Math.abs(c.shift);
    items.push(option(t('harp-help.gleicheTabs'),
      t(c.shift > 0 ? 'harp-help.songUp' : 'harp-help.songDown', { count: steps, x3: keyNow && keyThen ? `: ${keyNow} → ${keyThen}` : '' }),
      t('harp-help.keineBendingsDazu'),
      async () => {
        dialog.close();
        fixWrittenHarp(song);
        setPlayAs(cur.id, '');
        await setViewOption({ transpose: tv + c.shift });
        toast(t('harp-help.liedXShiftTransponiert', { x: c.shift > 0 ? '+' : '', shift: c.shift, name }));
      }, { good: true }));
    // Capo verschieben: gleiche Tabs und gleiche Griffe, nur der Kapodaster wandert mit
    const capo = Number(song.meta.capo) || 0;
    const newCapo = moveCapo(capo, c.shift);
    if (newCapo !== null && !readOnly) {
      const lbl = (n) => (n ? t('capo-help.capoCapo', { capo: n }) : t('capo-help.ohneCapo'));
      const item = option(t('harp-help.capoVerschieben'),
        t('harp-help.capoVerschiebenDetail', { from: lbl(capo), to: lbl(newCapo) }),
        t('harp-help.keineBendingsDazu'),
        () => {
          dialog.close();
          setPlayAs(cur.id, '');
          // die Tabs gehören jetzt zur eigenen Harp ({meta: harp} gilt fürs untransponierte Lied)
          let text = moveCapoInText(editor.value, newCapo);
          text = setMeta(text, 'harp', harpKeyName(to - tv));
          setEditorText(text, false);
          toast(t('harp-help.capoVerschobenToast', { capo: lbl(newCapo), name }));
        }, { good: true });
      // Hat das Lied schon einen Capo, ist Verschieben meist der einfachste Weg – dann zuerst
      if (capo > 0) items.unshift(item);
      else items.push(item);
    }
    const r = c.rewrite;
    const octave = { 12: t('harp-help.eineOktaveHoeher'), 24: t('harp-help.zweiOktavenHoeher'), '-12': t('harp-help.eineOktaveTiefer'), '-24': t('harp-help.zweiOktavenTiefer') }[r.octave] || '';
    const current = playAs === to;
    items.push(option(t('harp-help.gleicheTonart'),
      t('harp-help.tabsFuerDieName', { name, octave, x: r.missing ? t('harp-help.gibtEsAufDieser') : '' }),
      describe(r),
      () => {
        dialog.close();
        fixWrittenHarp(song);
        setPlayAs(cur.id, name);
        renderPreview();
        toast(t('harp-help.tabsFuerDieName2', { name }));
      }, { current, good: r.ok && !r.missing && !r.bends && !r.overs, disabled: !r.ok }));
    $('#hh-write').hidden = !current || readOnly || !r.ok || r.missing > 0;
  }
  $('#hh-options').replaceChildren(...items);
}

/** „Ich spiele auf“: eigene Harps zuerst, die passende ist markiert. */
function fillTo(from, selected) {
  const mine = myHarps().map(parseHarpKey);
  const opt = (k) => new Option(t('harp-help.harpkeynameHarpX', { harpKeyName: harpKeyName(k), x: k === from ? t('harp-help.passt') : '' }), String(k));
  const groups = [];
  if (mine.length) {
    const g = el('optgroup', { label: t('harp-help.meineHarps') });
    g.append(...mine.sort((a, b) => a - b).map(opt));
    groups.push(g);
  }
  const rest = HARP_KEYS.map((_, k) => k).filter((k) => !mine.includes(k));
  if (rest.length) {
    const g = el('optgroup', { label: mine.length ? t('harp-help.andere') : t('chord-tap.harp') });
    g.append(...rest.map(opt));
    groups.push(g);
  }
  toSel.replaceChildren(...groups);
  toSel.value = String(selected);
}

/** Vorauswahl: gewählte Harp, sonst passende eigene, sonst die mit den wenigsten Bendings. */
function defaultTo(song, tv, from) {
  const playAs = parseHarpKey(playAsOf(state.current.id));
  if (playAs >= 0) return playAs;
  const mine = myHarps().map(parseHarpKey);
  if (!mine.length || mine.includes(from)) return from;
  return mine
    .map((k) => ({ k, c: harpChoice(song, tv, k) }))
    .sort((a, b) => cost(a.c.rewrite) - cost(b.c.rewrite) || Math.abs(a.c.shift) - Math.abs(b.c.shift))[0].k;
}

function fillMine() {
  const mine = myHarps();
  $('#hh-mine').replaceChildren(...HARP_KEYS.map((name) => {
    const b = el('button', { type: 'button', textContent: name, title: t('harp-help.nameHarpHabeIch', { name }) });
    b.setAttribute('aria-pressed', String(mine.includes(name)));
    b.onclick = () => {
      const now = myHarps();
      prefs.set('myHarps', now.includes(name) ? now.filter((n) => n !== name) : [...now, name]);
      fillMine();
      const song = parseChordPro(editor.value);
      const tv = state.current.transpose || 0;
      const from = songHarp(song, tv).key;
      fillTo(from, defaultTo(song, tv, from)); // neue eigene Harp gleich vorschlagen
      fillOptions();
    };
    return b;
  }));
}

function fill() {
  const song = parseChordPro(editor.value);
  const tv = state.current.transpose || 0;
  const h = songHarp(song, tv);
  fromSel.replaceChildren(...HARP_KEYS.map((name, k) => new Option(t('harp-help.nameHarp', { name }), String(k))));
  fromSel.value = String(h.key);
  fromSel.disabled = readOnly;
  $('#hh-guess').hidden = !h.guessed;
  fillMine();
  fillTo(h.key, defaultTo(song, tv, h.key));
  fillOptions();
}

/** Harp-Hilfe für das geöffnete Lied (nur mit Mundharmonika-Tabs). */
export function openHarpHelp() {
  if (!state.current) return;
  if (!songHarp(parseChordPro(editor.value), 0)) return toast(t('harp-help.imLiedStehenKeine'));
  fill();
  dialog.showModal();
}

// „Tabs sind für“ korrigiert die geschätzte bzw. angegebene Harp: als {meta: harp} in den Text
fromSel.onchange = () => {
  const tv = state.current.transpose || 0;
  setEditorText(setMeta(editor.value, 'harp', harpKeyName(Number(fromSel.value) - tv)), false);
  fill();
};
toSel.onchange = fillOptions;

$('#hh-write').onclick = () => {
  const cur = state.current;
  const song = parseChordPro(editor.value);
  const tv = cur.transpose || 0;
  const to = parseHarpKey(playAsOf(cur.id));
  const c = harpChoice(song, tv, to);
  if (!c?.rewrite.ok) return;
  const before = editor.value;
  const id = cur.id;
  const name = harpKeyName(to);
  setPlayAs(id, '');
  setEditorText(setMeta(rewriteHarpText(before, c.rewrite.map), 'harp', harpKeyName(to - tv)), false);
  dialog.close();
  toast(t('harp-help.tabsFuerDieName3', { name }), {
    action: t('common.undo'),
    ms: 8000,
    onAction: () => {
      if (state.current?.id !== id) return;
      setEditorText(before, false);
      setPlayAs(id, name);
      renderPreview();
    },
  });
};

$('#btn-harp-help').onclick = openHarpHelp;
$('#harp-chip').onclick = openHarpHelp;
closeOnBackdrop(dialog);
