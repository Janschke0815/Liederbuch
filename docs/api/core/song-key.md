# `src/core/song-key.js`

[← Übersicht](../README.md)

Tonart eines Liedes für Liste und Suche („Tonart G“ findet alle Lieder in G – praktisch, um zur Mundharmonika passende Lieder zu finden). Reine Funktionen, kein DOM.

**Benutzt:** [`core/chords.js`](chords.md)  
**Benutzt von:** [`core/chord-suggest.js`](chord-suggest.md), [`storage/repository.js`](../storage/repository.md)

## Exportiert

### `writtenKey(song)`

Geschriebene Tonart: {key:} oder ersatzweise der erste Akkord (Grundton, „m“ bei Moll).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `{meta: object, blocks: object[]}` | Ergebnis von parseChordPro |

**Rückgabe:** `string` z. B. „G“, „Am“; '' wenn unbekannt

### `playedKey(key, steps = 0)`

Tonart nach der gespeicherten Transposition.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `key` | `string` | z. B. „G“ |
| `[steps]` | `number` |  |

**Rückgabe:** `string`

### `sameKey(a, b)`

Gleiche Tonart? Enharmonisch gleich zählt (F# = Gb), Dur und Moll werden unterschieden.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `a` | `string` |  |
| `b` | `string` |  |

### `splitKeyQuery(query)`

Tonart-Angabe aus einer Suche herauslösen: „Tonart G“, „tonart: Am“ oder „key:D“.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `query` | `string` |  |

**Rückgabe:** `{key: string, rest: string}` key: '' wenn keine Angabe; rest: übrige Suchwörter
