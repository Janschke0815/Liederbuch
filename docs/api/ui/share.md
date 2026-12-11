# `src/ui/share.js`

[← Übersicht](../README.md)

Lied teilen: über das Teilen-Menü des Geräts, als ChordPro-Datei, als Text oder als PDF – jeweils in der aktuellen Transposition.

**Benutzt:** [`formats/export-text.js`](../formats/export-text.md), [`formats/file-format.js`](../formats/file-format.md), [`formats/zip.js`](../formats/zip.md), [`i18n/index.js`](../i18n/index.md), [`settings/settings.js`](../settings/settings.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/song-actions.js`](song-actions.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/context-menus.js`](context-menus.md), [`ui/selection.js`](selection.md), [`ui/share-with.js`](share-with.md)

## Exportiert

### `shareSongsItems(getSongs, done = ()`

Menüpunkte „Teilen“ für mehrere Lieder (Auswahl in der Liste): Teilen-Menü des Geräts (Dateien),
ChordPro-Dateien als ZIP, alle als Text kopieren – jeweils in der gespeicherten Transposition.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `getSongs` | `() => Promise<object[]>` | liefert die Lieder erst beim Antippen |
| `[done]` | `() => void` | danach (z. B. Auswahl beenden) |

### `async shareSong()`

Dialog „Lied teilen“ für das geöffnete Lied.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `currentExport()`
- `songExport(s)` – Ein gespeichertes Lied in seiner gespeicherten Transposition (für das Teilen mehrerer Lieder).
- `uniqueNames(exports)` – Gleiche Dateinamen durchnummerieren („Lied.cho“, „Lied (2).cho“).
