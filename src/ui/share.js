// Lied teilen: über das Teilen-Menü des Geräts, als ChordPro-Datei, als Text oder als PDF –
// jeweils in der aktuellen Transposition.

import { t } from '../i18n/index.js';
import { transposeChordPro, chordproToText } from '../formats/export-text.js';
import { toWindowsText } from '../formats/file-format.js';
import { loadSettings } from '../settings/settings.js';
import { state } from './app-state.js';
import { $, closeOnBackdrop, download, toast } from './dom.js';
import { editor, flushSave } from './song.js';
import { printSong } from './song-actions.js';

const dialog = $('#share-dialog');

function currentExport() {
  const { current } = state;
  const tv = current.transpose || 0;
  const acc = current.accidentals || 'auto';
  const name = (current.title || t('books-ui.lied')).replace(/[\/:*?"<>|]+/g, '').trim() || t('books-ui.lied');
  return {
    name,
    chordpro: transposeChordPro(editor.value, tv, acc),
    text: chordproToText(editor.value, tv, acc, { harpLayout: loadSettings().harpLayout }),
  };
}
const asFile = ({ name, chordpro }) => new File([chordpro], `${name}.cho`, { type: 'text/plain' });

/** Dialog „Lied teilen“ für das geöffnete Lied. */
export async function shareSong() {
  if (!state.current) return toast(t('share.keinLiedGeoeffnet'));
  await flushSave();
  $('#share-title').textContent = state.current.title || t('list.untitled');
  $('#share-native').hidden = !navigator.canShare?.({ files: [asFile(currentExport())] }) && !navigator.share;
  dialog.showModal();
}
$('#btn-share').onclick = shareSong;
$('#share-native').onclick = async () => {
  const exp = currentExport();
  const file = asFile(exp);
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: exp.name, text: exp.name });
    else await navigator.share({ title: exp.name, text: exp.text });
    dialog.close();
  } catch (err) {
    if (err.name !== 'AbortError') toast(t('share.teilenNichtMoeglichMessage', { message: err.message }));
  }
};
$('#share-file').onclick = () => {
  const { name, chordpro } = currentExport();
  download(`${name}.cho`, toWindowsText(chordpro));
  dialog.close();
};
$('#share-text').onclick = async () => {
  try {
    await navigator.clipboard.writeText(currentExport().text);
    toast(t('share.textKopiertZumEinfuegen'));
  } catch {
    toast(t('share.kopierenNichtErlaubtBitte'));
  }
  dialog.close();
};
$('#share-pdf').onclick = async () => {
  dialog.close();
  await printSong({ ...state.current, chordpro: editor.value });
};
closeOnBackdrop(dialog);
