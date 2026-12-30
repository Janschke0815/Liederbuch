// Einstieg der App: steckt die Teile der Oberfläche zusammen und öffnet das erste Lied.
//
// Wo was steht:
//   ui/app-state.js     Liederbuch, Datenbanken, geöffnetes Lied
//   ui/dom.js           kleine Hilfen ($, toast, ask …)
//   ui/song.js          Lied öffnen/speichern, Vorschau, Transponieren, Liedinfo
//   ui/list.js          Liederliste mit Suche, Filtern, Sortierung
//   ui/view.js          Handy-Reiter, Editor ausblenden, Menü
//   ui/song-actions.js  Anlegen, Löschen, Duplizieren, Setliste
//   ui/snippets.js      Bausteine über dem Editor, Syntax-Hilfe
//   ui/preview-tools.js Zoom, Metronom
//   ui/paste.js         Text einfügen, Lesezeichen „Ins Liederbuch“
//   ui/add-songs.js     Anlegen mit Nachfrage bei doppelten Liedern
//   ui/files.js         Dateien öffnen, ZIP-Sicherung
//   ui/abo.js, ui/publish.js   Liederbuch abonnieren bzw. für eine Gruppe veröffentlichen
//   ui/all-books.js     Gesamtansicht „Alle Liederbücher“ (Leiste, Lied im eigenen Buch öffnen)
//   ui/trash.js, versions.js, share.js, capo-help.js, harp-help.js, context-menus.js
//   ui/app-keys.js, ui/shortcuts.js   Tastenkürzel
//   ui/modes-ui.js      Expertenmodus und Mundharmonika an/aus (Logik: modes.js, core/modes.js)
//   play-mode.js, print-ui.js, setlist-ui.js, settings-ui.js, sync-ui.js (+ books-ui.js)   größere Bereiche

import { lang, t } from './i18n/index.js';
import { bookKey, listBooks, PERSONAL } from './books.js';
import { prefs } from './prefs.js';
import { isSampleSong, SAMPLE_SONG } from './sample.js';
import { slimSetlist } from './storage/setlists.js';
import { splitAllBooksId } from './storage/all-books.js';
import { upgradeSongs } from './storage/upgrade.js';
import { APP_DATE, APP_VERSION } from './version.js';
import { setupPlayMode } from './play-mode.js';
import { setupPrint } from './print-ui.js';
import { setupSetlists } from './setlist-ui.js';
import { setupSettings } from './settings-ui.js';
import { setupSync } from './sync-ui.js';
import { setupLive } from './live-ui.js';
import { book, readOnly, repo, sets, state, services, versions } from './ui/app-state.js';
import { $, closeOnBackdrop, isMobile, toast } from './ui/dom.js';
import { flushSave, openSong, preview } from './ui/song.js';
import { listedSongs, refreshList } from './ui/list.js';
import { setView } from './ui/view.js';
import { checkBookmarkHash, openImport } from './ui/paste.js';
import { leaveAbo, openSubscribe, refreshAbo, startAbo } from './ui/abo.js';
import './ui/publish.js';
import './ui/all-books.js';
import { newSong, playSong } from './ui/song-actions.js';
import './ui/snippets.js';
import './ui/notes-import.js';
import './ui/scan-import.js';
import './ui/abc-tap.js';
import './ui/preview-tools.js';
import './ui/add-songs.js';
import { chooseFiles, saveBackup } from './ui/files.js';
import { backupDue } from './core/backup-reminder.js';
import './ui/trash.js';
import { showConflict } from './ui/versions.js';
import './ui/share.js';
import './ui/capo-help.js';
import './ui/harp-help.js';
import './ui/context-menus.js';
import './ui/app-keys.js';
import './ui/toolbar.js';
import './ui/chord-tap.js';
import './ui/chord-strip.js';
import './ui/share-with.js';
import './ui/selection.js';
import './ui/harp-from-notes.js';
import './ui/modes-ui.js';
import './ui/language.js';
import { initialModes } from './core/modes.js';
import { modesChosen, setModes } from './modes.js';

if (book.shared) document.title = t('app.nameLiederbuch', { name: book.name });
navigator.storage?.persist?.(); // Browser bitten, die Daten nicht automatisch zu löschen

// Version der App: in den Einstellungen und als Hinweis am App-Namen
const versionText = t('settings.version.label', {
  version: APP_VERSION,
  date: new Date(`${APP_DATE}T12:00`).toLocaleDateString(lang, lang === 'de' ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { dateStyle: 'medium' }),
});
$('#app-version').textContent = versionText;
$('#app-name').title = t('app.liederbuchVersiontext', { versionText });

// Einstellungen wirken live auf Vorschau und Import-Vorschau
setupSettings({ targets: () => [preview, $('#imp-preview'), $('#chord-view-sheet')] });
closeOnBackdrop('#print-dialog', '#settings-dialog');

// ---------- Größere Bereiche ----------

services.printer = setupPrint({ repo, beforeOpen: flushSave });

services.play = setupPlayMode({
  repo,
  // Blättern in der Reihenfolge der (ggf. gefilterten und sortierten) Liste
  getSongIds: async () => (await listedSongs()).map((s) => s.id),
  onClose: async (id) => {
    // auch dasselbe Lied neu öffnen: Tonart/♯♭ kann im Spielmodus geändert worden sein
    if (id) await openSong(id);
    refreshList(); // „zuletzt gespielt“ hat sich geändert
  },
});
$('#btn-play').onclick = () => playSong();

services.live = setupLive();

services.setlists = setupSetlists({
  repo,
  sets,
  toast,
  play: services.play,
  getCurrentId: () => state.current?.id || null,
  openSong: async (id) => {
    await openSong(id);
    if (isMobile()) setView('preview');
  },
  printSongs: (list, opts) => services.printer.printSongs(list, opts),
});

services.sync = setupSync({
  repo,
  extra: [{ key: 'setlists', repo: sets, slim: slimSetlist }],
  versions,
  onConflict: showConflict,
  book,
  toast,
  beforeSync: flushSave,
  beforeSwitch: flushSave,
  leaveAbo,
  refreshAbo,
  openSubscribe,
  // Neues Gerät: das unveränderte Beispiellied nicht in das gemeinsame Liederbuch tragen
  beforeConnect: async () => {
    const all = await repo.list();
    if (all.length && all.every((s) => isSampleSong(s.chordpro) && s.createdAt === s.updatedAt)) {
      for (const s of all) await repo.remove(s.id);
      await openSong(); // nicht im Editor stehen lassen – das erste Lied vom Abgleich öffnet sich dann von selbst
    }
  },
});

// Erste Schritte in der (fast) leeren Liste – list.js zeigt bzw. versteckt die Karte
const welcomeActions = { new: newSong, import: () => openImport(), open: chooseFiles, scan: () => $('#scan-input').click(), cloud: () => services.sync.openCloud() };
$('#welcome').addEventListener('click', (e) => welcomeActions[e.target.closest('[data-welcome]')?.dataset.welcome]?.());

// ---------- Start ----------

/**
 * Funktionsumfang beim ersten Start festlegen (core/modes.js): Wer die App schon nutzt, behält alle
 * Funktionen; wer neu anfängt, bekommt die einfache Ansicht. Danach entscheidet nur noch der Schalter.
 */
async function chooseModes(songs) {
  if (modesChosen()) return;
  const m = initialModes({
    songs: songs.map((s) => s.chordpro).filter((text) => !isSampleSong(text)),
    sample: SAMPLE_SONG,
    setlists: (await sets.list()).length,
    books: listBooks().length,
    synced: Boolean(localStorage.getItem(bookKey(book, 'sync.provider'))),
    harps: prefs.get('myHarps').length,
  });
  setModes({
    expert: prefs.get('uiLevel') ? undefined : m.expert,
    harp: prefs.get('harpTools') ? undefined : m.harp,
  });
}

async function start() {
  // ältere Schreibweisen (z. B. Harp-Tabs ohne Stern) in den eigenen Liedern umstellen – nicht in Abos
  const upgraded = readOnly ? 0 : await upgradeSongs(repo).catch(() => 0);
  if (upgraded) toast(t('app.harpSyntaxUpgraded', { count: upgraded }));
  let songs = await repo.list();
  await chooseModes(songs);
  // Beispiellied nur im persönlichen Liederbuch beim allerersten Start – weitere Bücher bleiben leer
  if (!songs.length && book.id === PERSONAL.id && !localStorage.getItem(bookKey(book, 'sync.provider'))) {
    // Entwurf aus der allerersten Version (localStorage) übernehmen, sonst Beispiel anlegen
    const draft = prefs.get('draft');
    await repo.create(draft.trim() ? draft : SAMPLE_SONG);
    prefs.remove('draft');
    songs = await repo.list();
  }
  // zuletzt geöffnetes Lied – auch beim Wechsel zwischen einem Buch und „Alle Liederbücher“ (dort hat es
  // das Buch vor der ID, storage/all-books.js)
  const last = prefs.get('lastSong');
  const plain = splitAllBooksId(last)?.songId || last;
  const again = songs.find((s) => s.id === last) || songs.find((s) => (splitAllBooksId(s.id)?.songId || s.id) === plain);
  await openSong((again || songs[0])?.id);
  setTimeout(remindBackup, 8000); // nicht gleich beim Öffnen dazwischenreden
}

/** Ohne Cloud-Abgleich ab und zu an eine Sicherung erinnern (core/backup-reminder.js). */
async function remindBackup() {
  const songs = (await repo.list()).filter((s) => !isSampleSong(s.chordpro));
  const due = backupDue({
    songs,
    synced: Boolean(localStorage.getItem(bookKey(book, 'sync.provider'))),
    readOnly,
    lastBackup: prefs.get('backupAt')[book.id],
    lastReminder: prefs.get('backupReminderAt')[book.id],
  });
  if (!due) return;
  prefs.setIn('backupReminderAt', book.id, new Date().toISOString());
  toast(t('backup.reminder', { count: songs.length }), {
    action: t('backup.now'),
    ms: 15000,
    onAction: saveBackup,
  });
}

services.started = start();
checkBookmarkHash();
startAbo();
