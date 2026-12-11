# `src/ui/paste.js`

[← Übersicht](../README.md)

Text einfügen: Akkorde-über-Text (z. B. von Ultimate Guitar) oder ChordPro wird zu Liedern. Auch Strg+V irgendwo in der App und das Lesezeichen „Ins Liederbuch“ landen hier. Mit Mundharmonika: zweite Fassung mit Harp-Tabs dazu – beide werden ein Lied (formats/merge-versions.js).

**Benutzt:** [`core/chordpro.js`](../core/chordpro.md), [`formats/merge-versions.js`](../formats/merge-versions.md), [`formats/paste-import.js`](../formats/paste-import.md), [`formats/ug-bookmarklet.js`](../formats/ug-bookmarklet.md), [`i18n/index.js`](../i18n/index.md), [`prefs.js`](../prefs.md), [`render/song-view.js`](../render/song-view.md), [`settings/settings.js`](../settings/settings.md), [`ui/add-songs.js`](add-songs.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/install-help.js`](install-help.md), [`ui/view.js`](view.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/files.js`](files.md), [`ui/scan-import.js`](scan-import.md)

## Exportiert

### `async openImport(text = '')`

Einfügen-Dialog öffnen, optional mit Text.

### `async takeUgLink(href)`

Installierte App, über das Lesezeichen (web+liederbuch:) geöffnet: beim Start aus der eigenen Adresse,
bei schon offenem Fenster über launchQueue (ui/files.js). Derselbe Link zweimal (Start meldet beides) zählt einmal.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `href` | `string` |  |

### `checkBookmarkHash`

`= takeUgFromHash`

Beim Start: kam die App über das Lesezeichen?

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `mergedSongs(override)` – Zwei Fassungen zu einem Lied: welche die Akkorde und welche die Harp-Tabs hat, wird gezählt.
- `pastedSongs()` – Eingefügter Text -> Lieder (Titel/Interpret aus den Feldern gelten nur bei einem Lied).
- `showMerge(on)`
- `infoText(songs)`
- `renderPreview()`
- `async takeUgFromHash()`
- `async showUgData(data)`
- `updateBookmarkLink()`
- `openBookmarkDialog()`
