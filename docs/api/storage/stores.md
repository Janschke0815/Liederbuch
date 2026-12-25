# `src/storage/stores.js`

[← Übersicht](../README.md)

Speicher-Backends. Alle haben dieselbe kleine Schnittstelle:

```text
  getAll() -> Promise<Record[]>
  get(id)  -> Promise<Record|undefined>
  put(record) / putMany(records) / delete(id) / clear()
```

Ein späterer Cloud-Sync setzt auf dieser Schnittstelle bzw. dem Repository auf.

**Benutzt von:** [`books-ui.js`](../books-ui.md), [`storage/all-books.js`](all-books.md), [`sync-ui.js`](../sync-ui.md), [`ui/abo.js`](../ui/abo.md), [`ui/app-state.js`](../ui/app-state.md), [`ui/song-actions.js`](../ui/song-actions.md)

## Exportiert

### `openIdbStore(dbName = 'liederbuch', storeName = 'songs')`

Dauerhafter Speicher im Browser (IndexedDB), ohne Fremdbibliothek.

### `openVersionsStore(dbName)`

Speicher für frühere Fassungen eines Liederbuchs.

### `deleteBookData(dbName)`

Alle Datenbanken eines Liederbuchs auf diesem Gerät löschen (Lieder, Setlisten, frühere Fassungen).

### `createMemoryStore()`

Flüchtiger Speicher, z. B. für Tests.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `wrapIdb(db, name)`
