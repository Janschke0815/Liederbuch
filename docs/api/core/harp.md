# `src/core/harp.js`

[← Übersicht](../README.md)

Mundharmonika-Tabs (Harp-Tabs): Kanalnummern über dem Text, als ChordPro-Anmerkung in eckigen Klammern.

```text
  [*4]  blasen       [*-4]  ziehen        [*+4]  blasen (andere Schreibweise)
  [*-3'] [*-3''] [*-3b]  Bendings        [*6o] [*6°]  Overblow
  [*7 8] [*(7 8)] [*7,8] [*7+8]  mehrere Löcher gleichzeitig – angezeigt als „(7 8)“
```

Der Stern macht die Klammer nach ChordPro-Standard zur Anmerkung (kein Akkord) – andere Programme zeigen den Tab so einfach über dem Text. Die ältere Form ohne Stern ([-4]) wird weiter gelesen. Diatonisch 1–10, chromatisch bis 16. Reine Funktionen, kein DOM.

**Benutzt von:** [`core/chord-place.js`](chord-place.md), [`core/chordpro.js`](chordpro.md), [`core/harp-melody.js`](harp-melody.md), [`core/harp-transpose.js`](harp-transpose.md), [`core/modes.js`](modes.md), [`formats/export-text.js`](../formats/export-text.md), [`formats/harp-import.js`](../formats/harp-import.md), [`formats/merge-versions.js`](../formats/merge-versions.md), [`formats/ug-import.js`](../formats/ug-import.md), [`render/song-view.js`](../render/song-view.md), [`ui/chord-tap.js`](../ui/chord-tap.md)

## Exportiert

### `isHarpNote(token)`

Einzelner Ton, z. B. "-4" oder "3'".

### `harpNotes(text)`

Töne in einer Klammer: „-4“ oder „*-4“ -> ['-4']; „7 8“, „(7 8)“, „7,8“, „7+8“ -> ['7', '8'].
Ein „+“ vor einer Zahl am Anfang bleibt Blaston („+4“), zwischen zwei Tönen trennt es.

**Rückgabe:** `string[] | null` null, wenn es keine Harp-Töne sind

### `isHarpTab(text)`

Inhalt einer Klammer: ein oder mehrere Töne (siehe harpNotes).

### `harpTabText(inner)`

Tab aus dem Inhalt einer Klammer, ohne den Stern der Anmerkung: „*-4“ und „-4“ -> „-4“.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `inner` | `string` | Text zwischen den eckigen Klammern |

**Rückgabe:** `string|null` null, wenn es kein Harp-Tab ist

### `harpTag(tab)`

Klammer für einen Harp-Tab nach ChordPro-Standard (als Anmerkung): „-4“ -> „[*-4]“.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `tab` | `string` | z. B. „-4“ oder „(7 8)“ (ein Stern davor wird nicht verdoppelt) |

**Rückgabe:** `string`

### `harpLabel(text)`

Anzeige eines Harp-Tabs: einzelner Ton wie geschrieben, mehrere Löcher gleichzeitig als „(7 8)“.

### `isHarpLine(line)`

Ganze Zeile aus Harp-Tönen (für den Import von "Tabs über dem Text"). Damit eine Zeile
wie "1 2 3" (z. B. Zählzeit) nicht versehentlich als Tab gilt: mindestens ein Ziehton
(-) oder Bending, oder mindestens drei Töne.
