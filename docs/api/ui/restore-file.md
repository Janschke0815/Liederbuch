# `src/ui/restore-file.js`

[← Übersicht](../README.md)

Lieder aus einer Abgleich-Datei zurückholen, z. B. aus einer älteren Version der Datei in Google Drive: zeigt, was darin anders ist als jetzt, und holt die ausgewählten Lieder zurück (formats/sync-file.js).

**Benutzt:** [`formats/sync-file.js`](../formats/sync-file.md), [`i18n/index.js`](../i18n/index.md), [`storage/repository.js`](../storage/repository.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/song.js`](song.md), [`ui/versions.js`](versions.md)  
**Benutzt von:** [`ui/files.js`](files.md)

## Exportiert

### `async openRestoreFile(name, data)`

Abgleich-Datei öffnen und fragen, welche Lieder zurückkommen sollen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `name` | `string` | Dateiname |
| `data` | `object` | Inhalt der Datei |

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `updateCount()`
- `row(item)` – Zeile zu einem Lied: Auswahl, was sich ändert, aufgeklappt der Text aus der Datei.
- `async restoreSelected()` – Ausgewähltes zurückholen. Was dabei ersetzt wird, steht danach unter „Frühere Fassungen“.
