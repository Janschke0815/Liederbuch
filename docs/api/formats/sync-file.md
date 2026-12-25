# `src/formats/sync-file.js`

[← Übersicht](../README.md)

Abgleich-Datei eines Liederbuchs (Format liederbuch-sync, z. B. eine ältere Version aus Google Drive) mit dem jetzigen Stand vergleichen – um einzelne Lieder daraus zurückzuholen. Reine Funktionen, kein DOM.

**Benutzt:** [`i18n/index.js`](../i18n/index.md), [`storage/repository.js`](../storage/repository.md), [`storage/upgrade.js`](../storage/upgrade.md), [`sync/song-versions.js`](../sync/song-versions.md), [`sync/sync-engine.js`](../sync/sync-engine.md)  
**Benutzt von:** [`ui/files.js`](../ui/files.md), [`ui/restore-file.js`](../ui/restore-file.md)

## Exportiert

### `isSyncFile(data)`

Ist das der Inhalt einer Abgleich-Datei?

### `compareSyncFile(data, records)`

Was ist in der Datei anders als jetzt? Lieder, die es nur jetzt gibt, bleiben unerwähnt.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `data` | `object` | Inhalt der Datei |
| `records` | `object[]` | alle Lieder jetzt, auch gelöschte (repo.allRecords()) |

**Rückgabe:**  {{bookName: string, foreign: boolean, same: number, items: {id: string, kind: 'changed'|'missing'|'trashed'|'revived', record: object, now: object|null}[]}} foreign: Die Datei hat kein einziges Lied mit diesem Liederbuch gemeinsam. kind: changed – anderer Inhalt; missing – gibt es hier nicht; trashed – hier inzwischen gelöscht; revived – war in der Datei gelöscht und ist jetzt wieder da
