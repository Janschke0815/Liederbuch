# `src/settings/settings.js`

[← Übersicht](../README.md)

Layout-Einstellungen: Standardwerte, Prüfung, Speichern, Anwenden. Angewendet wird ausschließlich über CSS-Variablen und data-Attribute auf einem .songbook-Element – Vorschau, Einstellungs-Muster und Druck nutzen dasselbe CSS.

**Benutzt:** [`core/playable.js`](../core/playable.md)  
**Benutzt von:** [`modes.js`](../modes.md), [`play-mode.js`](../play-mode.md), [`print-ui.js`](../print-ui.md), [`print/print-fonts.js`](../print/print-fonts.md), [`settings-ui.js`](../settings-ui.md), [`ui/context-menus.js`](../ui/context-menus.md), [`ui/harp-from-notes.js`](../ui/harp-from-notes.md), [`ui/notes-import.js`](../ui/notes-import.md), [`ui/omr-review.js`](../ui/omr-review.md), [`ui/paste.js`](../ui/paste.md), [`ui/share.js`](../ui/share.md), [`ui/song.js`](../ui/song.md)

## Exportiert

### `FONTS`

`= {`

### `CHORUS_STYLES`

`= {`

### `LINE_SPACING`

`= { compact: 1.1, normal: 1.25, wide: 1.45 }`

### `PAPERS`

`= ['A4', 'A5', 'Letter']`

### `DEFAULT_SETTINGS`

`= Object.freeze({`

### `sanitize(input = {})`

Macht aus beliebigen (z. B. alten oder kaputten) Werten gültige Einstellungen.

### `applySettings(el, settings)`

Setzt die Einstellungen auf ein .songbook-Element.

### `loadSettings(storage = globalThis.localStorage)`

Gespeicherte Einstellungen lesen (fehlende Werte = Standard, ältere Speicherformate werden übernommen).

**Rückgabe:** `object`

### `saveSettings(settings, storage = globalThis.localStorage)`

Einstellungen prüfen, speichern und überall anwenden (Ereignis „settingschange“).

**Rückgabe:** `object` die gespeicherten (geprüften) Einstellungen

### `diagramOptions(settings, known = '')`

Griffbild-Optionen für renderSong aus den Einstellungen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `settings` | `object` |  |
| `[known]` | `string` | eigene Griffe („Was kann ich spielen?“) – nur wenn „Nur neue Griffe zeigen“ an ist |

**Rückgabe:** `{instrument: string, leftHanded: boolean, hide: Set<string>|null}`
