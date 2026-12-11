# `src/storage/setlists.js`

[← Übersicht](../README.md)

Setlisten: geordnete Auswahl von Liedern, z. B. für einen Auftritt.

Datensatz:

```text
{
  id, name,
  date: 'JJJJ-MM-TT' oder ''              – z. B. Tag des Auftritts (sortiert die Übersicht)
  pinned: true/false                       – oben in der Übersicht angeheftet
  items: [{ songId, transpose, note }]   – transpose: null = Transposition des Liedes,
                                            sonst eigene Halbtöne nur für diese Setliste
         oder [{ songId: '', text }]       – Eintrag ohne Lied, z. B. „Pause“ oder „Ansage“
  createdAt, updatedAt, deletedAt          – wie bei Liedern (weiches Löschen für den Sync)
}
```

**Benutzt:** [`core/text.js`](../core/text.md), [`i18n/index.js`](../i18n/index.md), [`storage/repository.js`](repository.md)  
**Benutzt von:** [`app.js`](../app.md), [`setlist-ui.js`](../setlist-ui.md), [`sync/webdav.js`](../sync/webdav.md), [`ui/abo.js`](../ui/abo.md), [`ui/app-state.js`](../ui/app-state.md), [`ui/files.js`](../ui/files.md)

## Exportiert

### `isTextItem(i)`

Eintrag ohne Lied (Pause, Ansage …)?

### `slimSetlist(r)`

Alle gespeicherten bzw. synchronisierten Felder einer Setliste.

### `sortSetlists(list)`

Reihenfolge der Übersicht: angeheftete zuerst, dann mit Datum (neueste zuerst), dann ohne Datum alphabetisch.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `list` | `object[]` |  |

**Rückgabe:** `object[]` neues Array

### `shuffled(items, random = Math.random)`

Einträge zufällig mischen (neues Array).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `items` | `any[]` |  |
| `[random]` | `() => number` | für Tests austauschbar |

### `class SetlistRepository extends EventTarget`

Ereignisse wie SongRepository: "change" (eigene Änderung), "remote-change" (detail: ids).

#### `new SetlistRepository(store, { now = ()`

#### `async list()`

Alle Setlisten: angeheftete zuerst, dann mit Datum (neueste zuerst), dann alphabetisch.

#### `async get(id)`

Setliste mit dieser ID (gelöschte nicht).

#### `create(name, items = [])`

Neue Setliste anlegen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `name` | `string` |  |
| `[items]` | `{songId: string}[]` |  |

**Rückgabe:** `Promise<object>`

#### `update(id, changes)`

changes: { name?, items?, date?, pinned? }

#### `remove(id)`

Setliste löschen (bleibt als Grabstein für den Abgleich).

#### `restore(id)`

Gelöschte Setliste wiederherstellen.

#### `async allRecords()`

Alle Datensätze, auch gelöschte (für Abgleich und Sicherung).

#### `applyRemote(records)`

Setlisten aus dem Abgleich übernehmen – nur, was neuer ist als hier.

**Rückgabe:** `Promise<string[]>` IDs der übernommenen Setlisten

#### `replaceFromAbo(records)`

Setlisten eines Abos übernehmen: Abo-Setlisten werden ersetzt bzw. entfernt; eigene, hier
angelegte Setlisten (ohne Abo-Kennung) bleiben.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `records` | `object[]` | Setlisten aus dem Abo |

#### `async importRecords(records)`

Setlisten aus einer Sicherung übernehmen: neue kommen dazu, vorhandene nur, wenn die
Sicherung neuer ist. Zählt als eigene Änderung (wird also auch abgeglichen).

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `defaultId()`
- `cleanItems(items)`
