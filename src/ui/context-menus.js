// Kontextmenüs (Rechtsklick / langes Drücken) für Lieder in der Liste und für die Vorschau,
// außerdem Doppelklick (spielen) und Entf (löschen) in der Liste.

import { t } from '../i18n/index.js';
import { attachContextMenu } from '../context-menu.js';
import { loadSettings, saveSettings } from '../settings/settings.js';
import { listBooks, myBook } from '../books.js';
import { allBooks, book, readOnly, repo, state, versions } from './app-state.js';
import { $, isMobile, toast } from './dom.js';
import { isKnownChord, setKnownChord } from './chord-filter.js';
import { listEl } from './list.js';
import { selection, startSelection } from './list-select.js';
import { getViewZoom, setViewZoom } from './preview-tools.js';
import { editor, openSong, setViewOption, songHasHarp } from './song.js';
import { copySongsTo, deleteSong, duplicateSong, editSong, playSong, printSong, setlistMenu } from './song-actions.js';
import { openCapoHelp } from './capo-help.js';
import { openHarpHelp } from './harp-help.js';
import { shareSong } from './share.js';
import { openVersions } from './versions.js';
import { setView } from './view.js';
import { asExpert } from '../modes.js';
import { openInBookItem } from './all-books.js';

/** Abo: „In ‚Mein Liederbuch' kopieren“. */
const copyMineItem = (song) => ({
  label: t('context-menus.inNameKopieren', { name: myBook().name }), icon: 'paste', action: () => copySongsTo([song], myBook()),
});
/** „In anderes Liederbuch“: Untermenü mit allen Büchern, in die man schreiben darf (kopieren). */
function otherBookItem(song) {
  const targets = listBooks().filter((b) => b.id !== (song.bookId || book.id) && !b.abo && !b.readOnly);
  return {
    label: t('context-menus.otherBook'), icon: 'paste', disabled: !targets.length,
    items: targets.map((b) => ({ label: b.name, action: () => copySongsTo([song], b) })),
  };
}

/** Lieder für das Setlisten-Menü: frisch aus der Datenbank, falls inzwischen geändert. */
const songsById = (id) => async () => [await repo.get(id)].filter(Boolean);

attachContextMenu(listEl, '.song-item', async (btn) => {
  const id = btn.dataset.id;
  const song = await repo.get(id);
  if (!song) return null;
  if (readOnly) {
    return [
      { label: t('toolbar.short.open'), icon: 'eye', action: async () => { await openSong(id); if (isMobile()) setView('preview'); } },
      { label: t('sets.play'), icon: 'stage', hint: t('context-menus.doppelklick'), action: () => playSong(id) },
      openInBookItem(song),
      { label: t('context-menus.auswaehlen'), icon: 'select', hint: t('key.ctrlClick'), expert: true, action: () => startSelection(id) },
      '-',
      song.bookId !== myBook().id && copyMineItem(song),
      { label: t('print.druckenPdf'), icon: 'print', action: () => printSong(song) },
    ];
  }
  return [
    { label: t('toolbar.short.open'), icon: 'eye', action: async () => { await openSong(id); if (isMobile()) setView('preview'); } },
    { label: t('tabs.editor'), icon: 'edit', action: async () => { await openSong(id); editSong(); } },
    { label: t('sets.play'), icon: 'stage', hint: t('context-menus.doppelklick'), action: () => playSong(id) },
    { label: t('context-menus.auswaehlen'), icon: 'select', hint: t('key.ctrlClick'), expert: true, action: () => startSelection(id) },
    '-',
    asExpert(await setlistMenu(songsById(id))),
    { label: t('setlist-ui.duplizieren'), icon: 'paste', action: () => duplicateSong(id) },
    otherBookItem(song),
    { label: t('common.teilen'), icon: 'share', action: async () => { await openSong(id); shareSong(); } },
    { label: t('print.druckenPdf'), icon: 'print', action: () => printSong(song) },
    (await versions.list(id)).length > 0 && { label: t('versions.menu'), action: () => openVersions([id]) },
    '-',
    { label: t('common.delete'), icon: 'trash', danger: true, hint: t('key.del'), action: () => deleteSong(id) },
  ];
}, { title: (btn) => btn.querySelector('.song-item-title').textContent });

// Doppelklick spielt, Entf löscht (mit Rückgängig)
listEl.addEventListener('dblclick', async (e) => {
  const btn = e.target.closest('.song-item');
  if (!btn || selection.active) return; // im Auswahlmodus nur markieren
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  playSong(btn.dataset.id);
});
listEl.addEventListener('keydown', (e) => {
  const btn = e.target.closest('.song-item');
  if (btn && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    deleteSong(btn.dataset.id);
  }
});

/** Ein-/Ausschalter einer Anzeige-Einstellung als Menüpunkt. */
const toggleItem = (s, label, key, extra = {}) => ({
  label, checked: s[key], action: () => saveSettings({ ...s, [key]: !s[key] }), ...extra,
});

/** Menü an einem Griffbild: „Kann ich“ blendet es aus (eigene Griffe, „Was kann ich spielen?“). */
function diagramMenu(fig) {
  const name = fig.dataset.chord;
  const s = loadSettings();
  const known = isKnownChord(name);
  return [
    {
      label: known ? t('context-menus.nameKannIchNoch', { name }) : t('context-menus.nameKannIchGriffbild', { name }),
      action: () => {
        setKnownChord(name, !known);
        if (!known && !s.hideKnownDiagrams) saveSettings({ ...s, hideKnownDiagrams: true });
        if (!known) toast(t('context-menus.nameStehtJetztBei', { name }));
      },
    },
    toggleItem(s, t('settings.nurNeueGriffeZeigen'), 'hideKnownDiagrams'),
    toggleItem(s, t('settings.fuerLinkshaender'), 'leftHanded'),
    {
      label: t('settings.instrument'),
      items: [['guitar', t('settings.gitarre')], ['ukulele', t('settings.ukulele')]].map(([v, l]) => ({
        label: l, checked: s.instrument === v, action: () => saveSettings({ ...s, instrument: v }),
      })),
    },
  ];
}

attachContextMenu($('.preview-scroll'), '#preview', async (_target, origin) => {
  const { current } = state;
  if (!current) return null;
  const fig = origin?.closest?.('.chord-diagram');
  if (fig) return diagramMenu(fig);
  const tv = current.transpose || 0;
  const acc = current.accidentals || 'auto';
  const s = loadSettings();
  const zoom = getViewZoom();
  return [
    { label: t('common.halbtonHoeher'), icon: 'plus', hint: '+', action: () => setViewOption({ transpose: tv + 1 }) },
    { label: t('common.halbtonTiefer'), hint: '−', action: () => setViewOption({ transpose: tv - 1 }) },
    { label: t('context-menus.originaltonart'), disabled: tv === 0, action: () => setViewOption({ transpose: 0 }) },
    {
      label: t('preview.schreibweise'),
      expert: true,
      items: [['auto', 'automatisch'], ['sharp', t('context-menus.mit')], ['flat', t('context-menus.mit2')]].map(([v, l]) => ({
        label: l, checked: acc === v, action: () => setViewOption({ accidentals: v }),
      })),
    },
    { label: t('context-menus.capoHilfe'), action: openCapoHelp },
    ...(songHasHarp() ? [{ label: t('context-menus.harpHilfe'), harp: true, action: openHarpHelp }] : []),
    '-',
    { label: t('sets.play'), icon: 'stage', hint: 'F', action: () => playSong() },
    ...(readOnly ? [] : [{ label: t('tabs.editor'), icon: 'edit', action: editSong }]),
    openInBookItem(current),
    {
      label: t('settings.anzeigen2'),
      items: [
        toggleItem(s, 'Gitarren-Akkorde', 'showChords'),
        toggleItem(s, t('settings.griffbilder'), 'showDiagrams', { disabled: !s.showChords }),
        toggleItem(s, 'Mundharmonika-Tabs', 'showHarp', { harp: true }),
        {
          label: t('context-menus.harpTabsInEigener'),
          checked: s.harpLayout === 'split',
          disabled: !s.showHarp,
          harp: true,
          action: () => saveSettings({ ...s, harpLayout: s.harpLayout === 'split' ? 'inline' : 'split' }),
        },
        toggleItem(s, 'Gitarren-Tabs', 'showTabs'),
        toggleItem(s, t('common.noten'), 'showAbc'),
      ],
    },
    {
      label: t('common.groesse'),
      items: [
        { label: t('preview.groesser'), icon: 'plus', action: () => setViewZoom(zoom + 0.1) },
        { label: t('preview.kleiner'), action: () => setViewZoom(zoom - 0.1) },
        { label: t('preview.originalgroesse'), disabled: zoom === 1, action: () => setViewZoom(1) },
      ],
    },
    '-',
    !allBooks && asExpert(await setlistMenu(songsById(current.id))),
    readOnly && current.bookId !== myBook().id && copyMineItem(current),
    { label: t('common.teilen'), icon: 'share', action: shareSong },
    { label: t('print.druckenPdf'), icon: 'print', action: () => printSong({ ...current, chordpro: editor.value }) },
  ];
}, { title: () => state.current?.title || '' });
