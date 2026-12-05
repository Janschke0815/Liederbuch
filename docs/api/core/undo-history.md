# `src/core/undo-history.js`

[← Übersicht](../README.md)

Rückgängig/Wiederholen für den Liedtext: eine Folge von Ständen, ein Zeiger darauf. Getipptes wird zu einem Schritt zusammengefasst (wie im Textprogramm), Änderungen per Knopf (Akkord-Modus, Liedinfo, Bausteine) sind je ein eigener Schritt. Reine Logik, kein DOM.

**Benutzt von:** [`ui/song.js`](../ui/song.md)

## Exportiert

### `class UndoHistory`

Verlauf der Stände eines Textes.

#### `new UndoHistory(text = '')`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | Ausgangsstand (z. B. beim Öffnen des Liedes) |

#### `get current`

Aktueller Stand.

#### `get canUndo`

Gibt es einen Schritt zurück?

#### `get canRedo`

Gibt es einen rückgängig gemachten Schritt, der wiederhergestellt werden kann?

#### `undo()`

Einen Schritt zurück; liefert den Stand davor (oder null).

#### `redo()`

Einen rückgängig gemachten Schritt wiederherstellen; liefert den Stand (oder null).

### `changedRange(before, after)`

Wo unterscheiden sich zwei Texte? Für den Cursor nach Rückgängig: Anfang und Ende der Änderung im
neuen Text.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `before` | `string` |  |
| `after` | `string` |  |

**Rückgabe:** `{ start: number, end: number }`
