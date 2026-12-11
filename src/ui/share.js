// Lied teilen: über das Teilen-Menü des Geräts, als ChordPro-Datei, als Text oder als PDF –
// jeweils in der aktuellen Transposition.

import { t } from '../i18n/index.js';
import { transposeChordPro, chordproToText } from '../formats/export-text.js';
import { toWindowsText } from '../formats/file-format.js';
import { loadSettings } from '../settings/settings.js';
import { state } from './app-state.js';
import { $, closeOnBackdrop, download, toast } from './dom.js';
import { createZip } from '../formats/zip.js';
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

/** Dateiname aus dem Liedtitel (ohne Zeichen, die Dateisysteme nicht mögen). */
const fileName = (title) => (title || t('books-ui.lied')).replace(/[\/:*?"<>|]+/g, '').trim() || t('books-ui.lied');

/** Ein gespeichertes Lied in seiner gespeicherten Transposition (für das Teilen mehrerer Lieder). */
function songExport(s) {
  const tv = s.transpose || 0;
  const acc = s.accidentals || 'auto';
  return {
    name: fileName(s.title),
    chordpro: transposeChordPro(s.chordpro, tv, acc),
    text: chordproToText(s.chordpro, tv, acc, { harpLayout: loadSettings().harpLayout }),
  };
}

/** Gleiche Dateinamen durchnummerieren („Lied.cho“, „Lied (2).cho“). */
function uniqueNames(exports) {
  const seen = new Map();
  return exports.map((e) => {
    const n = (seen.get(e.name) || 0) + 1;
    seen.set(e.name, n);
    return n > 1 ? { ...e, name: `${e.name} (${n})` } : e;
  });
}

/**
 * Menüpunkte „Teilen“ für mehrere Lieder (Auswahl in der Liste): Teilen-Menü des Geräts (Dateien),
 * ChordPro-Dateien als ZIP, alle als Text kopieren – jeweils in der gespeicherten Transposition.
 * @param {() => Promise<object[]>} getSongs  liefert die Lieder erst beim Antippen
 * @param {() => void} [done]  danach (z. B. Auswahl beenden)
 */
export function shareSongsItems(getSongs, done = () => {}) {
  const exportsOf = async () => uniqueNames((await getSongs()).map(songExport));
  const canFiles = (() => {
    try {
      return Boolean(navigator.canShare?.({ files: [new File(['x'], 'x.cho', { type: 'text/plain' })] }));
    } catch {
      return false;
    }
  })();
  return [
    canFiles && {
      label: t('select.share.native'),
      action: async () => {
        const files = (await exportsOf()).map(asFile);
        try {
          await navigator.share({ files, title: t('list.count.songs', { count: files.length }) });
          done();
        } catch (err) {
          if (err.name !== 'AbortError') toast(t('share.teilenNichtMoeglichMessage', { message: err.message }));
        }
      },
    },
    {
      label: t('select.share.zip'),
      action: async () => {
        const list = await exportsOf();
        if (list.length === 1) download(`${list[0].name}.cho`, toWindowsText(list[0].chordpro));
        else {
          const zip = createZip(list.map((e) => ({ name: `${e.name}.cho`, data: toWindowsText(e.chordpro) })));
          download(`${t('list.count.songs', { count: list.length })}.zip`, new Blob([zip], { type: 'application/zip' }));
        }
        done();
      },
    },
    {
      label: t('select.share.text'),
      action: async () => {
        const list = await exportsOf();
        try {
          await navigator.clipboard.writeText(list.map((e) => e.text.trim()).join('\n\n\n'));
          toast(t('select.share.copied', { songs: t('list.count.songs', { count: list.length }) }));
          done();
        } catch {
          toast(t('share.kopierenNichtErlaubtBitte'));
        }
      },
    },
  ];
}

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
