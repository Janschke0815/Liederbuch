# `src/sync/account-provider.js`

[← Übersicht](../README.md)

Speicherort „Direkt-Abgleich“ für die Sync-Engine: Jeder Datensatz (Lied, Setliste, Buchname) ist eine Zeile in der verschlüsselten Evolu-Datenbank des Kontos. Alle Liederbücher eines Kontos liegen in derselben Datenbank und unterscheiden sich in der Spalte „book“. Das Übertragen übernimmt Evolu (evolu-db.js).

**Benutzt:** [`sync/sync-engine.js`](sync-engine.md)  
**Benutzt von:** [`sync-ui.js`](../sync-ui.md)

## Exportiert

### `accountBookKey(book)`

Kennung eines Liederbuchs im Konto (auf allen Geräten gleich).

### `class AccountProvider`

Sync-Anbieter über einer Zeilen-Datenbank.
db: { ready() – wartet, bis der Stand des Relays da ist; rows() – [{book, kind, rec, data}];
      version – Zahl, die sich mit jeder Änderung ändert; put(rows) – schreibt und wartet auf das Relay }

#### `new AccountProvider({ open, bookKey })`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `opts` | `{open: () => Promise<object>, bookKey: string}` | open: liefert die Datenbank (erst bei Bedarf geladen) |

#### `async read(knownVersion)`

Stand des Kontos für dieses Liederbuch (null: noch nichts da).

#### `async write(data, expectedVersion)`

Geänderte Datensätze schreiben.

#### `async listBooks()`

Alle Liederbücher im Konto mit Namen (für „auf diesem Gerät hinzufügen“).

**Rückgabe:** `Promise<{key: string, name: string}[]>`

#### `signOut()`

Anmeldung gilt für alle Liederbücher – „Trennen“ eines Buchs meldet das Konto nicht ab.
