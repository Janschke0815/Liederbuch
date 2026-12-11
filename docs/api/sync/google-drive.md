# `src/sync/google-drive.js`

[← Übersicht](../README.md)

Speicherschicht Google Drive: jedes Liederbuch ist eine JSON-Datei in Drive (Format liederbuch-sync).

```text
  eigen:       "Liederbuch.json" (persönliches Liederbuch) bzw. "Liederbuch – <Name>.json" (weitere
               eigene Bücher) im eigenen Drive – wird gesucht bzw. angelegt; teilen geht trotzdem
  gemeinsam:   Datei eines anderen (oder vor 2.2 angelegt), fest über ihre ID verbunden
```

Hier stehen nur die Drive-Zugriffe. Die Anmeldung kommt von außen (auth, siehe google-auth.js) – so lässt sich die Speicherung austauschen und mit einer Attrappe testen.

Rechte: Wer eine Datei nur lesen darf (Drive-Freigabe „Betrachter“), dem verweigert Google das Schreiben – unabhängig davon, was die App anzeigt. role() fragt die eigenen Rechte ab, die App schaltet das Liederbuch dann auf „nur lesen“.

Berechtigung "drive.file": Die App sieht ausschließlich Dateien, die sie selbst angelegt hat oder die man ihr über die Google-Dateiauswahl (Picker) gibt – nicht den Rest des Drives.

Geteilte Ordner und geteilte Ablagen (Shared Drives): Liegt die Datei in einem Ordner, den mehrere nutzen, gelten dessen Rechte – wer im Ordner bearbeiten darf, darf auch das Liederbuch bearbeiten, ohne eigene Einladung. Er öffnet die Datei einmal über die Dateiauswahl (drive.file). Alle Aufrufe tragen supportsAllDrives=true, sonst meldet Google Dateien in geteilten Ablagen als „nicht gefunden“. Rechte, die vom Ordner kommen (inherited), lassen sich nur im Ordner ändern, nicht an der Datei.

**Benutzt:** [`formats/file-format.js`](../formats/file-format.md), [`i18n/index.js`](../i18n/index.md), [`sync/google-auth.js`](google-auth.md), [`sync/sync-engine.js`](sync-engine.md)  
**Benutzt von:** [`sync-ui.js`](../sync-ui.md), [`sync/book-name.js`](book-name.md)

## Exportiert

### `PERSONAL_FILE`

`= 'Liederbuch.json'`

### `class NoAccessError extends Error`

Fehler: Auf ein gemeinsames Liederbuch gibt es keinen Zugriff mehr (gelöscht oder Freigabe entfernt).

#### `new NoAccessError()`

### `withAllDrives(url)`

Drive-Adresse mit supportsAllDrives=true (nötig für Dateien in geteilten Ablagen).

### `driveLocationUrl(info)`

Adresse in Google Drive, an der man die Datei findet: der Ordner, in dem sie liegt – nennt Google ihn
nicht (mit der Berechtigung drive.file fehlt er oft), die Drive-Suche nach ihrem Namen. Beides zeigt
die Datei in einer Liste, in der man sie verschieben kann (anders als die Vorschau).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `info` | `{name?: string, parents?: string[]}` | aus GoogleDriveProvider.info() |

### `class GoogleDriveProvider`

Speicherschicht Google Drive: eine JSON-Datei pro Liederbuch, Teilen über Drive-Freigaben.

#### `new GoogleDriveProvider({)`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `{{auth: import('./google-auth.js').GoogleAuth, apiKey?: string, appId?: string,` |  | book?: {shared?: boolean, fileId?: string\|null, readOnly?: boolean}, storage?: Storage, fetch?: typeof fetch, fileName?: string, fileIdKey?: string}} opts apiKey/appId: nur für die Google-Dateiauswahl (Einladung öffnen); nicht geheim fileName/fileIdKey: eigene Datei dieses Liederbuchs und wo ihre ID gemerkt wird fixedIdKey: wo die ID gemerkt wird, sobald die eigene Datei in einer geteilten Ablage liegt oder nicht mehr mir gehört (Standard: aus fileIdKey abgeleitet, „gdrive.fixedFileId…“) |

#### `get signedIn`

Gibt es ein gültiges Zugangstoken?

#### `signIn(opts)`

Anmelden (kleines Google-Fenster, siehe GoogleAuth.signIn).

#### `signOut()`

Abmelden; die Dateien in Drive bleiben erhalten.

#### `async listOwnBooks()`

Alle eigenen Liederbuch-Dateien dieses Google-Kontos (ohne das persönliche Liederbuch) –
damit ein anderes Gerät Liederbücher findet, die es noch nicht kennt.
shared: von hier aus mit anderen geteiltes Liederbuch (wird dort als gemeinsames Liederbuch geöffnet).

**Rückgabe:** `Promise<{fileId: string, name: string, shared: boolean}[]>`

#### `async ensureName(name)`

Datei in Drive umbenennen, falls sie noch anders heißt (z. B. nach dem Umbenennen des Liederbuchs).
Ohne Datei oder mit Leserechten passiert nichts.

#### `async read(knownVersion)`

Liederbuch aus Drive lesen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[knownVersion]` | `string` | zuletzt gelesene Version – ist sie gleich, wird nichts geladen |

**Rückgabe:** `Promise<null | {unchanged: true} | {data: object, version: string}>`

#### `async write(data, expectedVersion)`

Liederbuch nach Drive schreiben – nur, wenn die Datei noch die erwartete Version hat
(sonst ConflictError: neu lesen und zusammenführen; ein veralteter Stand überschreibt nie
einen neueren). Mit Leserechten: ReadOnlyError.

**Rückgabe:** `Promise<string>` neue Version

#### `async createShared(fileName, data)`

Neue gemeinsame Datei anlegen. @returns {Promise<{id, name}>}

#### `async info()`

Name, eigene Rechte und Besitzer der aktuellen Datei (null, wenn es noch keine gibt).
driveId: gesetzt, wenn die Datei in einer geteilten Ablage liegt (dann gibt es keinen Besitzer).
webViewLink: die Datei in Google Drive; parents: Ordner, in dem sie liegt (für „Ordner öffnen“).

#### `async role()`

Eigene Rolle für die aktuelle Datei: 'owner' | 'writer' | 'reader' | null (keine Datei).
Google setzt sie beim Schreiben selbst durch; die App richtet danach nur die Anzeige.

#### `async members()`

Wer Zugriff auf das Liederbuch hat (Personen und Gruppen).
inherited: Zugriff kommt vom Ordner bzw. der geteilten Ablage – ändern oder entfernen geht nur dort.

**Rückgabe:**  {Promise<{id: string, type: string, emailAddress: string, displayName: string, role: string, inherited: boolean}[]>}

#### `async invite(email, message, role = 'reader')`

Person per E-Mail einladen; Google verschickt die Einladung (mit message und dem Link zur Datei).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `email` | `string` |  |
| `message` | `string` |  |
| `[role='reader']` | `'reader'\|'writer'` | reader: nur lesen (Abonnent), writer: darf bearbeiten |

#### `async setMemberRole(permissionId, role)`

Rechte einer Person ändern ('reader' oder 'writer').

#### `async removeMember(permissionId)`

Zugriff einer Person entfernen.

#### `async pickShared({ fileId = '', mine = false, onForcedClose = null } = {})`

Google-Dateiauswahl für Liederbücher, die mit mir geteilt wurden.
Erst durch die Auswahl darf die App (Berechtigung drive.file) die Datei öffnen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[opts]` | `{fileId?: string, mine?: boolean, onForcedClose?: () => void}` | fileId: genau diese Datei vorauswählen (aus dem Einladungslink); mine: zuerst die eigene Ablage zum Durchklicken (selbst im Drive suchen, auch eigene Liederbücher); onForcedClose: wird aufgerufen, wenn die Auswahl über den eigenen „✕ Schließen“-Knopf geschlossen wurde – meist, weil Google darin einen Fehler zeigt |

**Rückgabe:** `Promise<{id, name} | null>`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `async driveError(res)` – Grund eines Drive-Fehlers (z. B. insufficientFilePermissions) und Meldung.
