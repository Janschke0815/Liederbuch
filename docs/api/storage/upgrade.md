# `src/storage/upgrade.js`

[← Übersicht](../README.md)

Gespeicherte Lieder beim Start auf neuere Schreibweisen umstellen. Läuft bei jedem Start, kostet aber kaum etwas: Ein Lied wird nur geschrieben, wenn sich sein Text wirklich ändert (dann gleicht der Sync es auch auf die anderen Geräte ab). Wichtig: Das zählt nicht als Bearbeitung – eine spätere Änderung von einem anderen Gerät gewinnt weiterhin (rewriteText in repository.js). Lieder, die später von einem Gerät mit älterer App kommen, werden beim nächsten Start umgestellt.

**Benutzt:** [`core/harp-transpose.js`](../core/harp-transpose.md)  
**Benutzt von:** [`app.js`](../app.md), [`formats/sync-file.js`](../formats/sync-file.md), [`sync/song-versions.js`](../sync/song-versions.md)

## Exportiert

### `upgradeSongText(chordpro)`

Liedtext auf die aktuelle Schreibweise bringen (bisher: Harp-Tabs als [*-4], {meta: harp C}).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `chordpro` | `string` |  |

**Rückgabe:** `string` derselbe Text, wenn nichts umzustellen ist

### `async upgradeSongs(repo)`

Alle Lieder eines Liederbuchs umstellen, deren Text sich dabei ändert (gelöschte bleiben, wie sie sind).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `repo` | `{list: () => Promise<{id: string, chordpro: string}[]>, rewriteText: (id: string, rewrite: (chordpro: string) => string) => Promise<boolean>}` |  |

**Rückgabe:** `Promise<number>` Anzahl umgestellter Lieder
