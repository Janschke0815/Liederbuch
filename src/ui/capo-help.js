// Capo-Hilfe: schlägt Capo-Lagen vor, in denen das Lied mit möglichst einfachen Griffen klingt wie
// bisher. Wählt man eine, ändern sich {capo} im Text und die Transposition – der Klang bleibt.
// Oben steht, wie man jetzt spielt, darunter nur die Lagen, die einfacher sind; der Rest ist eingeklappt.
// „Capo nur eintragen“ setzt {capo} ohne die Griffe zu ändern (Lied ist schon für Capo geschrieben).

import { t } from '../i18n/index.js';
import { parseChordPro } from '../core/chordpro.js';
import { transposeChord } from '../core/chords.js';
import { capoOptions, moveCapoInText, originalCapo } from '../core/capo.js';
import { isEasyChord } from '../core/chord-shapes.js';
import { getMeta, setMeta } from '../core/meta-edit.js';
import { harpKeyName, parseHarpKey } from '../core/harp-transpose.js';
import { chordNamer, songKey, usedChords } from '../render/song-view.js';
import { readOnly, state } from './app-state.js';
import { $, el, closeOnBackdrop, toast } from './dom.js';
import { editor, setEditorText, setViewOption } from './song.js';

const dialog = $('#capo-dialog');
const capoSel = $('#capo-set');

const capoLabel = (n) => (n ? t('capo-help.capoCapo', { capo: n }) : t('capo-help.ohneCapo'));

/** Griffe als Kästchen, Barré-Griffe hervorgehoben. */
function chordChips(chords) {
  return el('span', { className: 'capo-chords' },
    ...chords.map((c) => el('span', { className: isEasyChord(c) ? 'capo-chord' : 'capo-chord hard', textContent: c })));
}

/** „alle ohne Barré“ bzw. „2 Griffe mit Barré“. */
function scoreText(o) {
  const hard = o.total - o.easy;
  return hard ? t('capo-help.barre', { count: hard }) : t('capo-help.ohneBarre');
}

function optionButton(o, capoOld, badge) {
  const b = el('button', { type: 'button', disabled: readOnly },
    el('span', { className: 'capo-pos' }, capoLabel(o.capo),
      badge ? el('small', { className: 'capo-badge', textContent: badge }) : ''),
    chordChips(o.chords),
    el('span', { className: 'capo-score', textContent: scoreText(o) }));
  if (o.easy === o.total) b.classList.add('easy-all');
  b.onclick = async () => {
    dialog.close();
    const transpose = state.current.transpose + capoOld - o.capo;
    let text = moveCapoInText(editor.value, o.capo);
    // {meta: harp} gilt für das untransponierte Lied – mit der Transposition verschiebt sie sich mit, der Klang bleibt
    const harp = parseHarpKey(getMeta(text, 'harp'));
    if (harp >= 0) text = setMeta(text, 'harp', harpKeyName(harp + o.capo - capoOld));
    setEditorText(text, false);
    await setViewOption({ transpose });
    toast(o.capo ? t('capo-help.capoInDenCapo', { capo: o.capo }) : t('capo-help.ohneCapoGriffeAngepasst'));
  };
  return el('li', {}, b);
}

/** Kasten „So spielst du jetzt“: Capo, klingende Tonart, Griffe. */
function nowBox(song, now, capoOld, orig) {
  const k = songKey(song, { transpose: state.current.transpose, accidentals: state.current.accidentals });
  const sounding = k && (capoOld ? transposeChord(k.key, capoOld) : k.key);
  return [
    el('div', { className: 'capo-now-head' },
      el('span', { className: 'capo-sub', textContent: t('capo-help.soSpielstDu') }),
      el('strong', { textContent: capoLabel(capoOld) }),
      sounding ? el('span', { className: 'capo-key', textContent: t('capo-help.klingtIn', { key: sounding }) }) : '',
      el('span', { className: 'capo-score', textContent: scoreText(now) })),
    chordChips(now.chords),
    orig !== null && orig !== capoOld ? el('span', { className: 'capo-orig', textContent: t('capo-help.urspruenglich', { capo: capoLabel(orig) }) }) : '',
  ];
}

/** Capo-Hilfe für das geöffnete Lied. */
export function openCapoHelp() {
  if (!state.current) return;
  const song = parseChordPro(editor.value);
  const capoOld = Number(song.meta.capo) || 0;
  // klingende Akkorde = angezeigte (transponierte) Griffe + bisheriger Capo
  const sounding = usedChords(song).map((c) => transposeChord(c, state.current.transpose + capoOld, false));
  capoSel.value = String(capoOld || '');
  capoSel.disabled = readOnly;
  $('#capo-manual').hidden = readOnly;
  if (!sounding.length) {
    $('#capo-now').replaceChildren(el('span', { className: 'hint', textContent: t('capo-help.imLiedStehenNoch') }));
    $('#capo-options').replaceChildren();
    $('#capo-better').hidden = true;
    $('#capo-more').hidden = true;
    return dialog.showModal();
  }
  const all = capoOptions(sounding);
  // „jetzt“ mit den Griffen, wie sie in der Vorschau stehen
  const name = chordNamer(song, { transpose: state.current.transpose, accidentals: state.current.accidentals });
  const nowChords = [...new Set(usedChords(song).map(name))];
  const now = { capo: capoOld, chords: nowChords, easy: nowChords.filter(isEasyChord).length, total: nowChords.length };
  // Wurde der Capo schon verschoben: der ursprüngliche steht immer zur Wahl
  const orig = originalCapo(editor.value);
  const origOpt = orig !== null && orig !== capoOld
    ? all.find((o) => o.capo === orig) || capoOptions(sounding, { maxCapo: orig }).find((o) => o.capo === orig)
    : null;
  const better = all.filter((o) => o.easy > now.easy && o !== origOpt).slice(0, 3);
  const rest = all.filter((o) => o.capo !== capoOld && o !== origOpt && !better.includes(o)).sort((a, b) => a.capo - b.capo);
  $('#capo-now').replaceChildren(...nowBox(song, now, capoOld, orig));
  $('#capo-better').hidden = false;
  const items = better.map((o, i) => optionButton(o, capoOld, i === 0 ? t('capo-help.empfohlen') : ''));
  if (origOpt) items.push(optionButton(origOpt, capoOld, t('capo-help.original')));
  $('#capo-better-title').textContent = t(better.length || !origOpt ? 'capo-help.einfacher' : 'capo-help.zurueckOriginal');
  $('#capo-options').replaceChildren(...(items.length
    ? items
    : [el('li', { className: 'hh-note', textContent: t('capo-help.schonEinfach') })]));
  const more = $('#capo-more');
  more.hidden = !rest.length;
  more.open = false;
  $('#capo-more-list').replaceChildren(...rest.map((o) => optionButton(o, capoOld, '')));
  dialog.showModal();
}

// Capo nur eintragen: Griffe bleiben, das Lied klingt anders
capoSel.replaceChildren(new Option(t('editor.ohne'), ''),
  ...Array.from({ length: 11 }, (_, i) => new Option(t(`editor.${i + 1}Bund`), String(i + 1))));
capoSel.onchange = () => {
  if (!state.current || readOnly) return;
  const v = capoSel.value;
  // von Hand eingetragen = so steht das Lied; ein gemerkter ursprünglicher Capo gilt nicht mehr
  setEditorText(setMeta(setMeta(editor.value, 'capo', v), 'capo_original', ''), false);
  dialog.close();
  toast(t('capo-help.capoEingetragen', { capo: capoLabel(Number(v)) }));
};

$('#btn-capo-help').onclick = openCapoHelp;
$('#capo-chip').onclick = openCapoHelp;
closeOnBackdrop(dialog);
