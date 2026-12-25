# `src/ui/versions.js`

[← Übersicht](../README.md)

Frühere Fassungen: Was der Abgleich an einem Lied ersetzt hat, ansehen und zurückholen (sync/song-versions.js). Für ein Lied (Kontextmenü, Hinweis bei Konflikten) oder alle (Papierkorb).

**Benutzt:** [`i18n/index.js`](../i18n/index.md), [`storage/repository.js`](../storage/repository.md), [`sync/song-versions.js`](../sync/song-versions.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/context-menus.js`](context-menus.md)

## Exportiert

### `async openVersions(ids = null)`

Dialog „Frühere Fassungen“ öffnen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[ids]` | `string[] \| null` | nur diese Lieder; ohne Angabe alle mit früheren Fassungen |

### `async showConflict(ids)`

Hinweis: Lieder wurden hier und auf einem anderen Gerät geändert; die ersetzte Fassung ist aufgehoben.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `ids` | `string[]` |  |

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `versionText(v, now)` – Liedtext der Fassung; Zeilen, die im jetzigen Lied so nicht stehen, sind markiert.
- `async restore(id, v)` – Fassung zurückholen; die jetzige wird vorher selbst aufgehoben.
- `async render()`
