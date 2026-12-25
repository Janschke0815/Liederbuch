// Gemeinsamer Zustand der Oberfläche: welches Liederbuch, seine Datenbanken und das gerade
// geöffnete Lied. Alle ui-Module holen sich das hier, statt es herumzureichen.
//
// Ereignisse, auf die sich Module anmelden können (auf window, wenn nicht anders angegeben):
//   songopened        ein anderes Lied ist geöffnet (detail: id oder null)            ui/song.js
//   previewrendered   die Vorschau ist neu gezeichnet                                 ui/song.js
//   settingschange    Anzeige-Einstellungen geändert (detail: Einstellungen)          settings/settings.js
//   selectionchange   Mehrfachauswahl in der Liste geändert                           ui/list-select.js
//   playsong          Spielmodus zeigt ein Lied (detail: {chordpro, transpose, accidentals})  play-mode.js
//   metronome-beat    Schlag des Metronoms (detail: Nummer im Takt)                   ui/preview-tools.js
//   repo/sets 'change'         Lieder bzw. Setlisten geändert (eigene oder vom Abgleich)  storage/*.js
//   repo/sets 'remote-change'  nur Änderungen vom Abgleich (detail: IDs)                  storage/*.js
//   'remote-name' (BookNameStore)  Buch auf einem anderen Gerät umbenannt                 sync/book-name.js

import { activeBook, listBooks } from '../books.js';
import { openAllBooksStore } from '../storage/all-books.js';
import { SongRepository } from '../storage/repository.js';
import { SetlistRepository } from '../storage/setlists.js';
import { createMemoryStore, openIdbStore, openVersionsStore } from '../storage/stores.js';
import { SongVersions } from '../sync/song-versions.js';

/** Persönliches, eigenes, gemeinsames oder abonniertes Liederbuch – oder ALL („Alle Liederbücher“). */
export const book = activeBook();
/** Gesamtansicht: Lieder aller Bücher zusammen, nur zum Lesen; Setlisten gibt es dort nicht. */
export const allBooks = Boolean(book.all);
export const repo = new SongRepository(allBooks ? await openAllBooksStore(listBooks()) : await openIdbStore(book.dbName));
export const sets = new SetlistRepository(allBooks ? createMemoryStore() : await openIdbStore(book.dbName, 'setlists'));
/** Frühere Fassungen der Lieder (vom Abgleich ersetzt) und der zuletzt abgeglichene Stand. */
export const versions = new SongVersions(async () => (allBooks ? createMemoryStore() : openVersionsStore(book.dbName)));
// Lieder liegen im Speicher (SongRepository): wer zurück in die App kommt, könnte sie in einem anderen Tab
// geändert haben – dann beim nächsten Lesen frisch aus der Datenbank
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) repo.invalidate();
});

/**
 * Nur lesen (Text ändern, anlegen, löschen gesperrt): abonniertes Liederbuch, ein in Google Drive
 * geteiltes Liederbuch, für das man nur Leserechte hat, oder die Gesamtansicht „Alle Liederbücher“.
 */
export const readOnly = Boolean(book.abo || book.readOnly || book.all);

/** Veränderlicher Zustand. current: das geöffnete Lied (Datensatz aus repo) oder null. */
export const state = { current: null };

/**
 * Teile, die app.js beim Start einrichtet und die mehrere Module brauchen:
 *   printer   setupPrint()     – printSongs(list, opts)
 *   play      setupPlayMode()  – open(id, list?)
 *   setlists  setupSetlists()  – open(id)
 *   sync      setupSync()      – shareState(), openCloud({provider, members}), openNewBook({where, copy})
 *   live      setupLive()      – open()
 *   started   Promise, erfüllt sobald das erste Lied geöffnet ist
 */
export const services = { printer: null, play: null, setlists: null, sync: null, live: null, started: null };
