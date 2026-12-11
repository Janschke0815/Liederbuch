// Capo-Hilfe: schlägt Capo-Lagen vor, in denen das Lied mit möglichst einfachen Griffen klingt wie
// bisher. Wählt man eine, ändern sich {capo} im Text und die Transposition – der Klang bleibt.

import { t } from '../i18n/index.js';
import { parseChordPro } from '../core/chordpro.js';
import { transposeChord } from '../core/chords.js';
import { capoOptions } from '../core/capo.js';
import { getMeta, setMeta } from '../core/meta-edit.js';
import { harpKeyName, parseHarpKey } from '../core/harp-transpose.js';
import { usedChords } from '../render/song-view.js';
import { state } from './app-state.js';
import { $, el, closeOnBackdrop, toast } from './dom.js';
import { editor, setEditorText, setViewOption } from './song.js';

const dialog = $('#capo-dialog');

function optionButton(o, capoOld) {
  const b = el('button', { type: 'button' },
    el('span', { className: 'capo-pos', textContent: o.capo ? t('capo-help.capoCapo', { capo: o.capo }) : t('capo-help.ohneCapo') }),
    el('span', { className: 'capo-chords', textContent: o.chords.join('  ') }),
    el('span', {
      className: 'capo-score',
      textContent: (o.easy === o.total ? t('capo-help.alleEinfach') : t('capo-help.easyVonTotalEinfach', { easy: o.easy, total: o.total })) + (o.capo === capoOld ? t('capo-help.jetzt') : ''),
    }));
  if (o.capo === capoOld) b.classList.add('current');
  if (o.easy === o.total) b.classList.add('easy-all');
  b.onclick = async () => {
    dialog.close();
    if (o.capo === capoOld) return;
    const transpose = state.current.transpose + capoOld - o.capo;
    let text = setMeta(editor.value, 'capo', o.capo ? String(o.capo) : '');
    // {harp:} gilt für das untransponierte Lied – mit der Transposition verschiebt sie sich mit, der Klang bleibt
    const harp = parseHarpKey(getMeta(text, 'harp'));
    if (harp >= 0) text = setMeta(text, 'harp', harpKeyName(harp + o.capo - capoOld));
    setEditorText(text, false);
    await setViewOption({ transpose });
    toast(o.capo ? t('capo-help.capoInDenCapo', { capo: o.capo }) : t('capo-help.ohneCapoGriffeAngepasst'));
  };
  return b;
}

/** Capo-Hilfe für das geöffnete Lied. */
export function openCapoHelp() {
  if (!state.current) return;
  const song = parseChordPro(editor.value);
  const capoOld = Number(song.meta.capo) || 0;
  // klingende Akkorde = angezeigte (transponierte) Griffe + bisheriger Capo
  const sounding = usedChords(song).map((c) => transposeChord(c, state.current.transpose + capoOld, false));
  if (!sounding.length) return toast(t('capo-help.imLiedStehenNoch'));
  const all = capoOptions(sounding);
  const shown = all.slice(0, 4);
  const now = all.find((o) => o.capo === capoOld);
  if (now && !shown.includes(now)) shown.push(now);
  $('#capo-options').replaceChildren(...shown.map((o) => el('li', {}, optionButton(o, capoOld))));
  dialog.showModal();
}
$('#btn-capo-help').onclick = openCapoHelp;
closeOnBackdrop(dialog);
