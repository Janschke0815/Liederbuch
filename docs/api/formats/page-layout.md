# `src/formats/page-layout.js`

[← Übersicht](../README.md)

Text mit Positionen (aus einem PDF oder der Texterkennung eines Fotos) -> „Akkorde über dem Text“. Reine Funktionen, kein DOM. Danach übernimmt der Einfügen-Dialog (paste-import.js) wie bei kopiertem Text.

Das Wichtigste ist die Lage der Akkorde: In PDFs und Fotos ist die Schrift meist nicht gleichbreit, Leerzeichen sagen also nichts über die Spalte. Deshalb wird jeder Akkord über die x-Position auf den Buchstaben der Textzeile darunter gesetzt, über dem er steht.

**Benutzt:** [`core/chords.js`](../core/chords.md), [`formats/harp-import.js`](harp-import.md), [`formats/ug-import.js`](ug-import.md)  
**Benutzt von:** [`ui/scan-import.js`](../ui/scan-import.md)

## Datentypen

### `PlacedWord`

Ein Wort mit seiner Lage auf der Seite (y wächst nach unten, Einheit egal). `edges`, wenn bekannt:
linker Rand jedes Buchstabens (genauer als gleichmäßig verteilt).

## Exportiert

### `groupLines(words)`

Lose Wörter zu Zeilen bündeln (gleiche Höhe auf der Seite), oben nach unten, links nach rechts.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `PlacedWord[]` |  |

**Rückgabe:** `PlacedWord[][]`

### `splitWords(item, measure = (t)`

Ein Textstück mit mehreren Wörtern (PDF: „Am      G“) in Wörter teilen. Die Breite wird nach
`measure` verteilt (Breite eines Textes in der Schrift, Einheit egal), ohne gleichmäßig.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `item` | `PlacedWord` |  |
| `[measure]` | `(text: string) => number` |  |

**Rückgabe:** `PlacedWord[]`

### `repairChordLine(words)`

Akkordzeilen mit einzelnen Lesefehlern richten: Ist mindestens die Hälfte der Wörter einer Zeile ein
Akkord und lässt sich der Rest zu Akkorden lesen, wird er ersetzt (sonst bleibt die Zeile, wie sie ist).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `PlacedWord[]` |  |

**Rückgabe:** `PlacedWord[]`

### `findGutter(lines, cw)`

Senkrechte Lücke zwischen zwei Spalten suchen (Liedblatt oder Liederbuch zweispaltig): eine
x-Stelle im mittleren Teil der Seite, die kaum eine Zeile kreuzt, mit Textzeilen links und rechts
davon, die nebeneinander (auf gleicher Höhe) stehen. Ein einspaltiges Lied hat keine solche Stelle –
seine Textzeilen laufen über die Mitte.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `lines` | `PlacedWord[][]` |  |
| `cw` | `number` | Breite eines Zeichens |

**Rückgabe:** `{x: number, top: number, end: number}|null` x der Lücke; ab `top` stehen beide Spalten nebeneinander, bei `end` endet die längere

### `splitColumns(lines, cw)`

Zweispaltige Seite in Lesereihenfolge: was über den beiden Spalten steht (Titel, Interpret) und
darunter (Fußzeile) bleibt, wie es ist; dazwischen erst die linke Spalte von oben nach unten, dann
die rechte. Eine Zeile über die ganze Breite mitten auf der Seite (z. B. nächstes Lied) trennt ab.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `lines` | `PlacedWord[][]` |  |
| `cw` | `number` |  |

**Rückgabe:** `PlacedWord[][][]` Abschnitte in Lesereihenfolge, je mit ihren Zeilen

### `layoutLines(lines)`

Zeilen einer Seite -> Text „Akkorde über dem Text“. Akkordzeilen (und Harp-Zeilen) werden über
der folgenden Textzeile ausgerichtet, große Abstände werden zu Leerzeilen (Strophen).
Zweispaltige Seiten werden Spalte für Spalte gelesen (siehe splitColumns).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `lines` | `PlacedWord[][]` | von oben nach unten, Wörter von links nach rechts |

**Rückgabe:** `string`

### `layoutPages(pages)`

Mehrere Seiten -> ein Text (Seiten durch eine Leerzeile getrennt).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `pages` | `PlacedWord[][][]` | je Seite die Zeilen |

**Rückgabe:** `string`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `dropPageNumbers(lines)` – Zeilen einer Seite ohne Seitenzahl oben oder unten.
- `repairChord(text)` – Ein Wort, das fast ein Akkord ist, zum Akkord machen – sonst null.
- `charWidth(lines)` – Breite eines Zeichens, geschätzt aus den Textzeilen (Median).
- `setTextLine(words, cw)` – Textzeile setzen: Wörter mit einem Leerzeichen (große Lücken werden breiter, z. B. „Oh   oh“).
- `charIndex(word, x, cw)` – Welcher Buchstabe eines Worts liegt bei x? (Ein Akkord beginnt meist genau am Buchstaben.)
- `columnAt(x, set, cw)` – Spalte in einer gesetzten Textzeile, über der die x-Position liegt (auch links davor: negativ).
- `placeTokens(words, colOf)` – Akkord- bzw. Tab-Zeile an die gegebenen Spalten setzen (nie zwei Zeichen übereinander).
- `layoutBlock(lines, cw, height)` – Zeilen einer Spalte (oder einer einspaltigen Seite) setzen.
