# `src/app.js`

[← Übersicht](README.md)

Einstieg der App: steckt die Teile der Oberfläche zusammen und öffnet das erste Lied.

Wo was steht:

```text
  ui/app-state.js     Liederbuch, Datenbanken, geöffnetes Lied
  ui/dom.js           kleine Hilfen ($, toast, ask …)
  ui/song.js          Lied öffnen/speichern, Vorschau, Transponieren, Liedinfo
  ui/list.js          Liederliste mit Suche, Filtern, Sortierung
  ui/view.js          Handy-Reiter, Editor ausblenden, Menü
  ui/song-actions.js  Anlegen, Löschen, Duplizieren, Setliste
  ui/snippets.js      Bausteine über dem Editor, Syntax-Hilfe
  ui/preview-tools.js Zoom, Metronom
  ui/paste.js         Text einfügen, Lesezeichen „Ins Liederbuch“
  ui/add-songs.js     Anlegen mit Nachfrage bei doppelten Liedern
  ui/files.js         Dateien öffnen, ZIP-Sicherung
  ui/abo.js, ui/publish.js   Liederbuch abonnieren bzw. für eine Gruppe veröffentlichen
  ui/all-books.js     Gesamtansicht „Alle Liederbücher“ (Leiste, Lied im eigenen Buch öffnen)
  ui/trash.js, versions.js, share.js, capo-help.js, harp-help.js, context-menus.js
  ui/app-keys.js, ui/shortcuts.js   Tastenkürzel
  ui/modes-ui.js      Expertenmodus und Mundharmonika an/aus (Logik: modes.js, core/modes.js)
  play-mode.js, print-ui.js, setlist-ui.js, settings-ui.js, sync-ui.js (+ books-ui.js)   größere Bereiche
```

**Benutzt:** [`books.js`](books.md), [`core/backup-reminder.js`](core/backup-reminder.md), [`core/modes.js`](core/modes.md), [`i18n/index.js`](i18n/index.md), [`live-ui.js`](live-ui.md), [`modes.js`](modes.md), [`play-mode.js`](play-mode.md), [`prefs.js`](prefs.md), [`print-ui.js`](print-ui.md), [`sample.js`](sample.md), [`setlist-ui.js`](setlist-ui.md), [`settings-ui.js`](settings-ui.md), [`storage/all-books.js`](storage/all-books.md), [`storage/setlists.js`](storage/setlists.md), [`storage/upgrade.js`](storage/upgrade.md), [`sync-ui.js`](sync-ui.md), [`ui/abc-tap.js`](ui/abc-tap.md), [`ui/abo.js`](ui/abo.md), [`ui/add-songs.js`](ui/add-songs.md), [`ui/all-books.js`](ui/all-books.md), [`ui/app-keys.js`](ui/app-keys.md), [`ui/app-state.js`](ui/app-state.md), [`ui/capo-help.js`](ui/capo-help.md), [`ui/chord-strip.js`](ui/chord-strip.md), [`ui/chord-tap.js`](ui/chord-tap.md), [`ui/context-menus.js`](ui/context-menus.md), [`ui/dom.js`](ui/dom.md), [`ui/files.js`](ui/files.md), [`ui/harp-from-notes.js`](ui/harp-from-notes.md), [`ui/harp-help.js`](ui/harp-help.md), [`ui/language.js`](ui/language.md), [`ui/list.js`](ui/list.md), [`ui/modes-ui.js`](ui/modes-ui.md), [`ui/notes-import.js`](ui/notes-import.md), [`ui/paste.js`](ui/paste.md), [`ui/preview-tools.js`](ui/preview-tools.md), [`ui/publish.js`](ui/publish.md), [`ui/scan-import.js`](ui/scan-import.md), [`ui/selection.js`](ui/selection.md), [`ui/share-with.js`](ui/share-with.md), [`ui/share.js`](ui/share.md), [`ui/snippets.js`](ui/snippets.md), [`ui/song-actions.js`](ui/song-actions.md), [`ui/song.js`](ui/song.md), [`ui/toolbar.js`](ui/toolbar.md), [`ui/trash.js`](ui/trash.md), [`ui/versions.js`](ui/versions.md), [`ui/view.js`](ui/view.md), [`version.js`](version.md)  

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `async chooseModes(songs)` – Funktionsumfang beim ersten Start festlegen (core/modes.js): Wer die App schon nutzt, behält alle
- `async start()`
- `async remindBackup()` – Ohne Cloud-Abgleich ab und zu an eine Sicherung erinnern (core/backup-reminder.js).
