# `src/ui/app-state.js`

[← Übersicht](../README.md)

Gemeinsamer Zustand der Oberfläche: welches Liederbuch, seine Datenbanken und das gerade geöffnete Lied. Alle ui-Module holen sich das hier, statt es herumzureichen.

Ereignisse, auf die sich Module anmelden können (auf window, wenn nicht anders angegeben):

```text
  songopened        ein anderes Lied ist geöffnet (detail: id oder null)            ui/song.js
  previewrendered   die Vorschau ist neu gezeichnet                                 ui/song.js
  settingschange    Anzeige-Einstellungen geändert (detail: Einstellungen)          settings/settings.js
  selectionchange   Mehrfachauswahl in der Liste geändert                           ui/list-select.js
  playsong          Spielmodus zeigt ein Lied (detail: {chordpro, transpose, accidentals})  play-mode.js
  metronome-beat    Schlag des Metronoms (detail: Nummer im Takt)                   ui/preview-tools.js
  repo/sets 'change'         Lieder bzw. Setlisten geändert (eigene oder vom Abgleich)  storage/*.js
  repo/sets 'remote-change'  nur Änderungen vom Abgleich (detail: IDs)                  storage/*.js
  'remote-name' (BookNameStore)  Buch auf einem anderen Gerät umbenannt                 sync/book-name.js
```

**Benutzt:** [`books.js`](../books.md), [`storage/all-books.js`](../storage/all-books.md), [`storage/repository.js`](../storage/repository.md), [`storage/setlists.js`](../storage/setlists.md), [`storage/stores.js`](../storage/stores.md), [`sync/song-versions.js`](../sync/song-versions.md)  
**Benutzt von:** [`app.js`](../app.md), [`live-ui.js`](../live-ui.md), [`print-ui.js`](../print-ui.md), [`setlist-ui.js`](../setlist-ui.md), [`ui/abc-tap.js`](abc-tap.md), [`ui/abo.js`](abo.md), [`ui/add-songs.js`](add-songs.md), [`ui/all-books.js`](all-books.md), [`ui/app-keys.js`](app-keys.md), [`ui/capo-help.js`](capo-help.md), [`ui/chord-strip.js`](chord-strip.md), [`ui/chord-tap.js`](chord-tap.md), [`ui/context-menus.js`](context-menus.md), [`ui/files.js`](files.md), [`ui/harp-from-notes.js`](harp-from-notes.md), [`ui/harp-help.js`](harp-help.md), [`ui/list.js`](list.md), [`ui/notes-import.js`](notes-import.md), [`ui/paste.js`](paste.md), [`ui/publish.js`](publish.md), [`ui/restore-file.js`](restore-file.md), [`ui/selection.js`](selection.md), [`ui/share-with.js`](share-with.md), [`ui/share.js`](share.md), [`ui/snippets.js`](snippets.md), [`ui/song-actions.js`](song-actions.md), [`ui/song.js`](song.md), [`ui/trash.js`](trash.md), [`ui/versions.js`](versions.md)

## Exportiert

### `book`

`= activeBook()`

Persönliches, eigenes, gemeinsames oder abonniertes Liederbuch – oder ALL („Alle Liederbücher“).

### `allBooks`

`= Boolean(book.all)`

Gesamtansicht: Lieder aller Bücher zusammen, nur zum Lesen; Setlisten gibt es dort nicht.

### `repo`

`= new SongRepository(allBooks ? await openAllBooksStore(listBooks()) : await openIdbStore(bo`

### `sets`

`= new SetlistRepository(allBooks ? createMemoryStore() : await openIdbStore(book.dbName, 'se`

### `versions`

`= new SongVersions(async () => (allBooks ? createMemoryStore() : openVersionsStore(book.dbNa`

Frühere Fassungen der Lieder (vom Abgleich ersetzt) und der zuletzt abgeglichene Stand.

### `readOnly`

`= Boolean(book.abo \|\| book.readOnly \|\| book.all)`

Nur lesen (Text ändern, anlegen, löschen gesperrt): abonniertes Liederbuch, ein in Google Drive
geteiltes Liederbuch, für das man nur Leserechte hat, oder die Gesamtansicht „Alle Liederbücher“.

### `state`

`= { current: null }`

Veränderlicher Zustand. current: das geöffnete Lied (Datensatz aus repo) oder null.

### `services`

`= { printer: null, play: null, setlists: null, sync: null, live: null, started: null }`

Teile, die app.js beim Start einrichtet und die mehrere Module brauchen:
  printer   setupPrint()     – printSongs(list, opts)
  play      setupPlayMode()  – open(id, list?)
  setlists  setupSetlists()  – open(id)
  sync      setupSync()      – shareState(), openCloud({provider, members}), openNewBook({where, copy})
  live      setupLive()      – open()
  started   Promise, erfüllt sobald das erste Lied geöffnet ist
