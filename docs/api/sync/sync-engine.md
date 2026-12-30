# `src/sync/sync-engine.js`

[← Übersicht](../README.md)

Abgleich der lokalen Datenbank mit einer gemeinsamen Datei in der Cloud.

Prinzip: Jedes Gerät hat eine vollständige lokale Kopie (offline nutzbar). Beim Abgleich wird pro Lied die neuere Fassung genommen (updatedAt), Löschungen sind Grabsteine. Dadurch ist das Zusammenführen in jeder Reihenfolge und beliebig oft wiederholbar: Überschreibt ein Gerät versehentlich eine fremde Änderung in der Cloud, lädt das andere Gerät sie beim nächsten Abgleich einfach wieder hoch. Zusätzlich merkt sich jedes Gerät je Lied den letzten gemeinsamen Stand und hebt ersetzte Fassungen auf (song-versions.js): So fallen gleichzeitige Änderungen auf, und nichts geht verloren.

Ein Anbieter (Provider) braucht nur:

```text
  read(knownVersion) -> null (noch keine Datei) | {unchanged: true} | {data, version, rewrite?}
  write(data, expectedVersion) -> neue version; wirft ConflictError, wenn sich die Datei
                                  inzwischen geändert hat
```

**Benutzt:** [`i18n/index.js`](../i18n/index.md), [`storage/repository.js`](../storage/repository.md), [`sync/song-versions.js`](song-versions.md)  
**Benutzt von:** [`formats/sync-file.js`](../formats/sync-file.md), [`sync-ui.js`](../sync-ui.md), [`sync/abo-client.js`](abo-client.md), [`sync/account-provider.js`](account-provider.md), [`sync/dropbox.js`](dropbox.md), [`sync/google-auth.js`](google-auth.md), [`sync/google-drive.js`](google-drive.md), [`sync/webdav-client.js`](webdav-client.md), [`sync/webdav.js`](webdav.md)

## Exportiert

### `SYNC_FORMAT`

`= 'liederbuch-sync'`

### `SYNC_VERSION`

`= 2`

2: zusätzlich Setlisten ("setlists"); Version-1-Dateien werden weiter gelesen

### `class ConflictError extends Error`

Fehler: Die Datei in der Cloud wurde inzwischen geändert – neu lesen und zusammenführen.

#### `new ConflictError()`

### `class ReadOnlyError extends Error`

Fehler: Nur Leserechte – dieses Liederbuch darf hier nicht geändert werden.

#### `new ReadOnlyError(msg = t('sync.sync-engine.nurLesenFuerDieses')`

### `class AuthError extends Error`

Fehler: Anmeldung nötig oder abgelaufen (die Oberfläche zeigt dann „Neu anmelden“).

#### `new AuthError(msg = t('sync.state.auth')`

### `mergeRecords(local, remote, slim = slimRecord, bases = null)`

Führt lokale und entfernte Datensätze zusammen. Es gewinnt die neuere Fassung.

Mit bases (zuletzt abgeglichener Stand je Lied, song-versions.js) erkennt der Abgleich außerdem, wer seitdem
etwas geändert hat: Nur eine Seite – sie gewinnt, auch wenn die andere (ohne echte Änderung) den späteren
Zeitstempel trägt. Beide – Konflikt: Die neuere gewinnt, die andere steht in lost.
Steht in der Cloud etwas anderes, das aber nicht jünger ist als der gemeinsame Stand, hat ein Gerät eine
Änderung versehentlich überschrieben (gleichzeitiges Schreiben) – das zählt nicht als Änderung.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `local` | `object[]` |  |
| `remote` | `object[]` |  |
| `[slim]` | `(r: object) => object` |  |
| `[bases]` | `Map<string, {hash: string, updatedAt: string, mine: boolean}> \| null` |  |

**Rückgabe:**  {{merged: object[], toLocal: object[], remoteChanged: boolean, mine: Set<string>, lost: {record: object, conflict: boolean, keep: boolean}[]}} mine: IDs, deren Fassung von hier kommt; lost: ersetzte Fassungen (nur mit bases)

### `class SyncEngine extends EventTarget`

Status: 'off' | 'idle' | 'syncing' | 'offline' | 'auth' | 'error'
Ereignisse: "status" (bei jeder Änderung von state/lastSync/error), "conflict" (detail: IDs von Liedern, die
hier und woanders geändert wurden – die ersetzte Fassung liegt in versions)

#### `new SyncEngine(repo, provider, { pollMs = 15000, debounceMs = 1500, beforeSync, extra = [], readOnly = false, versions = null } = {})`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `repo` |  | Lieder (SongRepository) |
| `provider` |  | Cloud-Anbieter |
| `opts.extra` |  | weitere Sammlungen, z. B. [{ key: 'setlists', repo, slim }] |
| `opts.versions` |  | gemeinsamer Stand und frühere Fassungen der Lieder (SongVersions) |
| `opts.readOnly` |  | nur holen, nie schreiben (Liederbuch mit Leserechten) |

#### `start()`

Startet automatischen Abgleich (nach Änderungen, regelmäßig, beim Zurückkehren).

#### `stop()`

Abgleich beenden (Verbindung trennen).

#### `schedule()`

Abgleich bald ausführen (kurz gewartet, damit mehrere Änderungen zusammen übertragen werden).

#### `sync()`

Ein Abgleich; laufen schon einer, folgt direkt danach ein weiterer.
