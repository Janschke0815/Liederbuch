# `src/ui/song.js`

[← Übersicht](../README.md)

Das geöffnete Lied: öffnen, automatisch speichern, Vorschau, Transponieren und die Liedinfo (Titel, Capo, Takt … über dem Editor).

**Benutzt:** [`core/capo.js`](../core/capo.md), [`core/chordpro.js`](../core/chordpro.md), [`core/chords.js`](../core/chords.md), [`core/harp-transpose.js`](../core/harp-transpose.md), [`core/meta-edit.js`](../core/meta-edit.md), [`core/undo-history.js`](../core/undo-history.md), [`i18n/index.js`](../i18n/index.md), [`prefs.js`](../prefs.md), [`render/abc-view.js`](../render/abc-view.md), [`render/song-view.js`](../render/song-view.md), [`settings/settings.js`](../settings/settings.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/abc-tap.js`](abc-tap.md), [`ui/add-songs.js`](add-songs.md), [`ui/app-keys.js`](app-keys.md), [`ui/capo-help.js`](capo-help.md), [`ui/chord-strip.js`](chord-strip.md), [`ui/chord-tap.js`](chord-tap.md), [`ui/context-menus.js`](context-menus.md), [`ui/files.js`](files.md), [`ui/harp-from-notes.js`](harp-from-notes.md), [`ui/harp-help.js`](harp-help.md), [`ui/language.js`](language.md), [`ui/list.js`](list.md), [`ui/notes-import.js`](notes-import.md), [`ui/preview-tools.js`](preview-tools.md), [`ui/publish.js`](publish.md), [`ui/restore-file.js`](restore-file.md), [`ui/selection.js`](selection.md), [`ui/share.js`](share.md), [`ui/snippets.js`](snippets.md), [`ui/song-actions.js`](song-actions.md), [`ui/trash.js`](trash.md), [`ui/versions.js`](versions.md), [`ui/view.js`](view.md)

## Exportiert

### `editor`

`= $('#editor')`

### `preview`

`= $('#preview')`

### `undoEdit()`

Letzte Änderung am Liedtext zurücknehmen (Strg+Z, Knopf ↶).

### `redoEdit()`

Zurückgenommene Änderung wiederherstellen (Strg+Y bzw. Strg+Umschalt+Z, Knopf ↷).

### `separateNextEdit()`

Die nächste Änderung im Editor wird ein eigener Schritt im Verlauf (Bausteine).

### `setStatus(text, kind = '')`

Anzeige rechts über dem Editor (Punkt an der Diskette): „Ungespeichert …“, „Gespeichert“, Fehler.

### `async saveNow()`

Sofort speichern (Diskette, Strg+S); ist schon alles gespeichert, wird das kurz bestätigt.

### `isDirty()`

Gibt es Tipp-Änderungen, die noch nicht gespeichert sind?

### `renderPreview()`

Vorschau, Tonart-Anzeige und Liedinfo aus dem Editor-Text neu zeichnen.

### `songHasHarp()`

Hat das geöffnete Lied Mundharmonika-Tabs? (für Menüs)

### `updateControls()`

Knöpfe passend zum geöffneten Lied (Transposition, Schreibweise, gesperrt ohne Lied).

### `async openSong(id)`

Lied öffnen (id leer = keins). Speichert vorher Ungespeichertes.

### `async flushSave()`

Getipptes sofort speichern (sonst geschieht das 0,5 s nach der letzten Taste).

### `async setViewOption(changes)`

Ansicht des Liedes ändern und speichern (transpose, accidentals).

### `setEditorText(text, keepCursor = true, group = null)`

Text im Editor ersetzen, als hätte man getippt (Vorschau, Speichern, Rückgängig).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |
| `[keepCursor]` | `boolean` |  |
| `[group]` | `string\|null` | gleiche Gruppe kurz hintereinander = ein Schritt im Verlauf (z. B. Titel tippen) |

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `history()`
- `typingGroup(e)` – Getipptes: Schreiben bzw. Löschen am Stück wird ein Schritt; Einfügen, Ziehen u. Ä. je ein eigener.
- `updateUndoButtons()`
- `stepHistory(dir)`
- `showHarpChip(harp)` – „Harp C“ in der Leiste über der Vorschau und Feld „Harp“ in der Liedinfo (öffnen beide die Harp-Hilfe,
- `fillMeta()`
