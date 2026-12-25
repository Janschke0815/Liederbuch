# `src/sync/song-versions.js`

[← Übersicht](../README.md)

Gemeinsamer Stand und frühere Fassungen der Lieder – nur auf diesem Gerät, in einer eigenen kleinen Datenbank je Liederbuch. Die Cloud-Datei bleibt, wie sie ist; Geräte mit älterer App stört das nicht.

Je Lied ein Eintrag: { id, base, versions }

```text
  base      zuletzt abgeglichener Stand: { hash, updatedAt, mine } – daran erkennt der Abgleich, wer seitdem
            etwas geändert hat (sync-engine.js, mergeRecords). mine: Dieser Stand kam von diesem Gerät.
  versions  beim Abgleich oder Wiederherstellen ersetzte Fassungen, neueste zuerst (höchstens MAX_VERSIONS):
            Lied-Felder + { hash, savedAt, conflict }
```

**Benutzt:** [`storage/repository.js`](../storage/repository.md), [`storage/upgrade.js`](../storage/upgrade.md)  
**Benutzt von:** [`formats/sync-file.js`](../formats/sync-file.md), [`sync/sync-engine.js`](sync-engine.md), [`ui/app-state.js`](../ui/app-state.md), [`ui/versions.js`](../ui/versions.md)

## Exportiert

### `MAX_VERSIONS`

`= 20`

### `fingerprint(r)`

Inhalt eines Liedes zum Vergleichen – ohne Zeitstempel. Automatisch umgestellte Schreibweisen
(storage/upgrade.js) zählen nicht als Änderung. Alle gelöschten Lieder gelten als gleich.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `r` | `object` | Datensatz (lokal oder aus der Cloud) |

**Rückgabe:** `string`

### `class SongVersions`

Gemeinsamer Stand und frühere Fassungen eines Liederbuchs.

#### `new SongVersions(open, { now = ()`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `open` | `() => Promise<object>` | öffnet den Speicher (storage/stores.js) – erst beim ersten Zugriff |
| `[opts]` | `{now?: () => string}` |  |

#### `bases()`

Zuletzt abgeglichener Stand aller Lieder.

**Rückgabe:** `Promise<Map<string, {hash: string, updatedAt: string, mine: boolean}>>`

#### `setBases(records, mine)`

Nach einem erfolgreichen Abgleich: diese Fassungen haben jetzt Cloud und Gerät gemeinsam.
Endgültig gelöschte Lieder verlieren auch ihre früheren Fassungen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `records` | `object[]` | alle zusammengeführten Lieder |
| `mine` | `Set<string>` | IDs, deren Fassung von diesem Gerät kam |

#### `add(items)`

Ersetzte Fassungen aufheben. Gelöschte, leere und schon aufgehobene werden übergangen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `items` | `{record: object, conflict?: boolean, keep?: boolean}[]` | keep: auch dann aufheben, wenn gerade erst eine Fassung dazukam (eigene oder noch nicht abgeglichene Änderung) |

**Rückgabe:** `Promise<string[]>` IDs der neu aufgehobenen Fassungen, die ein Konflikt waren

#### `list(id)`

Frühere Fassungen eines Liedes, neueste zuerst.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `id` | `string` |  |

**Rückgabe:** `Promise<object[]>`

#### `all()`

Alle Lieder mit früheren Fassungen, zuletzt ersetzte zuerst.

**Rückgabe:** `Promise<{id: string, versions: object[]}[]>`

#### `forget(id)`

Frühere Fassungen eines Liedes vergessen (Lied endgültig gelöscht).

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `hashText(text)` – Kurzer Hash eines Textes (cyrb53) – nur zum Wiedererkennen, nicht für Sicherheit.
