# `src/core/chord-suggest.js`

[← Übersicht](../README.md)

Akkorde schneller setzen: Vorschläge aus der Tonart des Liedes und Akkorde einer Strophe auf eine andere übertragen. Reine Logik, kein DOM (Oberfläche: ui/chord-tap.js, ui/chord-strip.js).

**Benutzt:** [`core/chord-place.js`](chord-place.md), [`core/chordpro.js`](chordpro.md), [`core/chords.js`](chords.md), [`core/song-key.js`](song-key.md), [`formats/merge-versions.js`](../formats/merge-versions.md)  
**Benutzt von:** [`ui/chord-strip.js`](../ui/chord-strip.md), [`ui/chord-tap.js`](../ui/chord-tap.md)

## Exportiert

### `ROOTS`

`= ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']`

Grundtöne für die Akkord-Tasten (mit ♯ bzw. ♭, wie Gitarristen sie meist schreiben).

### `QUALITIES`

`= ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9', 'dim', '6']`

Akkordarten für die Akkord-Tasten ('' = Dur).

### `keyChords(key)`

Leitereigene Akkorde einer Tonart, die häufigsten zuerst: Dur I IV V vi ii iii (dazu V7),
Moll i iv v VI III VII.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `key` | `string` | z. B. „G“, „Am“, „Bb“ |

**Rückgabe:** `string[]` [] bei unbekannter Tonart

### `suggestChords(text)`

Akkorde zum schnellen Setzen: die des Liedes (in ihrer Reihenfolge), danach Vorschläge aus der Tonart
({key:} oder erster Akkord), die noch fehlen – ohne Tonart gängige Griffe.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ChordPro-Text |

**Rückgabe:** `{used: string[], suggested: string[]}`

### `blockOfLine(text, line)`

Abschnitt, zu dem eine Zeile gehört (Index in song.blocks), sonst -1.

### `chordSource(text, line)`

Vorlage für „Akkorde wie …“: der letzte Abschnitt derselben Art vor diesem, der Akkorde hat (Strophe
nimmt Strophe, Refrain nimmt Refrain) – nur, wenn dieser Abschnitt selbst noch keine hat.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |
| `line` | `number` | eine Zeile des Abschnitts, der Akkorde bekommen soll |

**Rückgabe:** `{from: number, label: string|null, kind: string|null} | null` from: Index in song.blocks

### `copyBlockChords(text, from, to)`

Akkorde eines Abschnitts auf einen anderen übertragen: Zeile für Zeile, jeder Akkord an dieselbe Silbe
(gleiche Nummer in der Zeile – so passen Strophen zur Melodie). Vorhandene Akkorde bleiben; hat die
Zielzeile weniger Silben, landet der Rest an der letzten.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |
| `from` | `number` | Index des Abschnitts mit Akkorden (song.blocks) |
| `to` | `number` | Index des Abschnitts, der sie bekommt |

**Rückgabe:** `{text: string, count: number}` neuer Text und Zahl der gesetzten Akkorde

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `anchor(text, col)` – Stelle in einer Zeile als Silben-Nummer (Strophen passen Silbe für Silbe zur Melodie, nicht Wort für Wort).
- `columnOf(text, syllable)` – Spalte zur Silben-Nummer in einer anderen Zeile (weniger Silben: die letzte).
