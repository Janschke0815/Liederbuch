# `src/storage/all-books.js`

[← Übersicht](../README.md)

Gesamtansicht „Alle Liederbücher“: ein Speicher, der die Lieder aller Liederbücher zusammen liefert. Er hat dieselbe kleine Schnittstelle wie openIdbStore (getAll, get, put …), deshalb arbeiten SongRepository, Liste, Suche, Vorschau, Spielmodus und Druck damit wie mit einem einzelnen Buch.

Lied-IDs bekommen das Buch davor („band~<id>“), denn dasselbe Lied kann in zwei Büchern mit derselben ID liegen (z. B. nach „Lieder übernehmen“). Jedes Lied trägt bookId und bookName. Schreiben (Transposition, Notiz) geht in die Datenbank seines Buchs – wie eine Änderung offline; der Abgleich nimmt sie mit, sobald das Buch wieder geöffnet ist. Anlegen und Löschen gibt es hier nicht (die Ansicht ist nur zum Lesen).

**Benutzt:** [`i18n/index.js`](../i18n/index.md), [`storage/stores.js`](stores.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/all-books.js`](../ui/all-books.md), [`ui/app-state.js`](../ui/app-state.md)

## Exportiert

### `allBooksId(bookId, songId)`

ID eines Liedes in der Gesamtansicht.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `bookId` | `string` |  |
| `songId` | `string` |  |

### `splitAllBooksId(id)`

Buch und ursprüngliche ID aus einer ID der Gesamtansicht.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `id` | `string` |  |

**Rückgabe:** `{bookId: string, songId: string}|null` null, wenn die ID kein Buch enthält

### `async openAllBooksStore(books, open = (dbName)`

Speicher über die Lieder aller Liederbücher.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `books` | `{id: string, name: string, dbName: string}[]` | aus listBooks() – die Reihenfolge zählt |
| `[open]` | `(dbName: string) => Promise<object>` | Datenbank eines Buchs öffnen (Tests: Speicher im RAM) |

**Rückgabe:** `Promise<object>` Store mit getAll, get, put, putMany, delete, clear, close
