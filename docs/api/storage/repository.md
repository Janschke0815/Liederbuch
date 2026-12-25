# `src/storage/repository.js`

[← Übersicht](../README.md)

Lieder verwalten: anlegen, ändern, löschen, suchen, Export/Import. Kennt nur die Store-Schnittstelle (siehe stores.js), nicht IndexedDB selbst.

Datensatz:

```text
{
  id, chordpro,
  title, artist, sortTitle,          – aus dem ChordPro-Text abgeleitet (für Liste/Suche)
  transpose, accidentals,            – gespeicherte Ansicht pro Lied
  createdAt, updatedAt, deletedAt    – ISO-Zeitstempel; deletedAt = gelöscht (für späteren Sync)
}
```

**Benutzt:** [`core/chordpro.js`](../core/chordpro.md), [`core/fuzzy.js`](../core/fuzzy.md), [`core/song-key.js`](../core/song-key.md), [`core/text.js`](../core/text.md), [`i18n/index.js`](../i18n/index.md)  
**Benutzt von:** [`books-ui.js`](../books-ui.md), [`formats/sync-file.js`](../formats/sync-file.md), [`print-ui.js`](../print-ui.md), [`storage/setlists.js`](setlists.md), [`sync/song-versions.js`](../sync/song-versions.md), [`sync/sync-engine.js`](../sync/sync-engine.md), [`sync/webdav.js`](../sync/webdav.md), [`ui/abo.js`](../ui/abo.md), [`ui/add-songs.js`](../ui/add-songs.md), [`ui/app-state.js`](../ui/app-state.md), [`ui/files.js`](../ui/files.md), [`ui/restore-file.js`](../ui/restore-file.md), [`ui/song-actions.js`](../ui/song-actions.md), [`ui/versions.js`](../ui/versions.md)

## Exportiert

### `EXPORT_FORMAT`

`= 'liederbuch'`

### `EXPORT_VERSION`

`= 2`

2: zusätzlich Papierkorb (trash); Setlisten stehen in der Sicherungsdatei der App

### `normalize`

`= foldText`

Für die Suche vereinfachen (siehe core/text.js) – alter Name, bleibt für bestehende Aufrufer.

### `deriveSummary(chordpro)`

Titel, Interpret, Sortiertitel, Tags, Liednummer, Jahr und Tonart aus dem ChordPro-Text ableiten (für Liste und Suche).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `chordpro` | `string` |  |

**Rückgabe:** `{title: string, artist: string, sortTitle: string, tags: string[], number: string, year: string, key: string}` key: {key:} oder ersatzweise der erste Akkord (ohne Transposition)

### `initials(text)`

Anfangsbuchstaben der Wörter („Country Roads, Take Me Home“ -> „crtmh“) – für die Suche nach Kürzeln.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | bereits vereinfacht (normalize) |

### `SYNC_FIELDS`

`= ['id', 'chordpro', 'transpose', 'accidentals', 'note', 'createdAt', 'updatedAt', 'deletedA`

note: private Notiz zum Lied (nicht im Druck)

### `slimRecord(r)`

Nur die Felder, die abgeglichen und gesichert werden (SYNC_FIELDS).

### `fullRecord(r)`

Vollständiger Datensatz aus einem schlanken (z. B. aus der Cloud).

### `isNewer(a, b, slim = slimRecord)`

Welche Fassung gewinnt? Die mit dem späteren updatedAt; bei Gleichstand entscheidet der
Inhalt, damit alle Geräte zum selben Ergebnis kommen.

### `class SongRepository extends EventTarget`

Ereignisse: "change" bei eigenen Änderungen (detail bei update: {id, listChanged} – listChanged false,
wenn sich nur Liedtext, Notiz o. Ä. geändert hat, nicht was die Liste zeigt), "remote-change" (detail: ids)
wenn Änderungen von anderen Geräten übernommen wurden.

Die Lieder bleiben nach dem ersten Lesen im Speicher (bei großen Liederbüchern sonst bei jedem Neuzeichnen
der Liste alle aus IndexedDB); jeder Schreibvorgang verwirft den Zwischenspeicher, invalidate() ebenso.

#### `new SongRepository(store, { now = ()`

#### `invalidate()`

Zwischenspeicher verwerfen – z. B. wenn ein anderer Tab dieselbe Datenbank geändert haben kann.

#### `async tags()`

Alle verwendeten Tags mit Anzahl, alphabetisch.

#### `async trash()`

Gelöschte Lieder (Papierkorb), zuletzt gelöschte zuerst.

#### `purge(id)`

Endgültig leeren: Inhalt entfernen. Der Grabstein bleibt (ohne Text), damit andere
Geräte beim Abgleich die Löschung weiter kennen.

#### `static sort(songs)`

Lieder nach Sortiertitel, dann Interpret sortieren (ändert das Array).

#### `async keys()`

Alle verwendeten Tonarten (wie gespielt, also mit gespeicherter Transposition) mit Anzahl.

#### `async list({ query = '', tag = '', deep = false } = {})`

Alle Lieder alphabetisch; optional gefiltert (Titel/Interpret, sonst Liedtext).
„Tonart G“ in der Suche filtert nach der Tonart, wie gespielt (mit gespeicherter Transposition).
Passt kein Titel, Interpret oder Tag, kommen ähnlich geschriebene dazu (Tippfehler, core/fuzzy.js) –
sie stehen am Ende, ab der Stelle fuzzyFrom des Ergebnisses.
deep (Enter im Suchfeld): gründlicher – mehr Tippfehler, nach Klang, im ganzen Liedtext; höchstens 50,
die besten zuerst (Ergebnis mit deep: true).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[opts]` | `{query?: string, tag?: string, deep?: boolean}` |  |

**Rückgabe:** `Promise<object[] & {fuzzyFrom?: number, deep?: boolean}>`

#### `async get(id)`

Lied mit dieser ID (gelöschte nicht).

**Rückgabe:** `Promise<object|undefined>`

#### `create(chordpro = '', extra = {})`

Neues Lied anlegen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `chordpro` | `string` | Liedtext |
| `[extra]` | `object` | weitere Felder, z. B. {transpose, accidentals, note} |

**Rückgabe:** `Promise<object>` der neue Datensatz

#### `update(id, changes)`

Ändert chordpro, transpose und/oder accidentals.

#### `rewriteText(id, rewrite)`

Text automatisch umschreiben (neue Schreibweise beim Start) – keine Bearbeitung durch den Nutzer.
Der Zeitstempel rückt deshalb nur um 1 ms weiter und nicht auf jetzt: Sonst gälte die alte Fassung
eines lange nicht benutzten Geräts als die neueste und überschriebe beim Abgleich alle anderen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `id` | `string` |  |
| `rewrite` | `(chordpro: string) => string` | liefert denselben Text, wenn nichts zu tun ist |

**Rückgabe:** `Promise<boolean>` true: Text hat sich geändert

#### `remove(id)`

Löscht weich: Datensatz bleibt als Grabstein für einen späteren Sync erhalten.

#### `restore(id)`

Holt ein (weich) gelöschtes Lied zurück – für "Rückgängig".

#### `async allRecords()`

Alle Datensätze einschließlich gelöschter (Grabsteine) – für den Sync.

#### `applyRemote(records)`

Übernimmt Fassungen von anderen Geräten, aber nur, wenn sie neuer sind als die lokale
(falls hier inzwischen weiter bearbeitet wurde, bleibt die lokale Fassung).

**Rückgabe:** `Promise<string[]>` geänderte IDs

#### `replaceFromAbo(records)`

Stand eines Abos übernehmen: Was im Abo steht, gilt; was fehlt, wird entfernt (endgültig – ein
Abo hat keinen Papierkorb). Die eigene Notiz bleibt. Transposition und Schreibweise kommen vom
Herausgeber, sobald er sie ändert (bzw. beim ersten Mal); bis dahin bleibt, was man selbst
eingestellt hat. Abo-Dateien ohne diese Angaben (vor 2.1) lassen die eigene Einstellung stehen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `{{id: string, chordpro: string, transpose?: number, accidentals?: string,` |  | createdAt?: string, updatedAt?: string}[]} records |

**Rückgabe:** `Promise<{added: number, changed: number, removed: number}>`

#### `async exportData()`

Alle Lieder und den Papierkorb als Sicherung ({format, version, songs, trash}).

#### `importData(data)`

Führt eine Sicherung zusammen: neue Lieder kommen dazu, vorhandene werden nur
überschrieben, wenn die Sicherung neuer ist.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `defaultId()`
- `firstLine(chordpro)` – Erste Zeile Liedtext (ohne Akkorde, Direktiven, Kommentare).
- `lyricsText(chordpro)` – Nur Zeichen aus dem Liedtext, ohne Akkorde und Direktiven – für die Volltextsuche.
