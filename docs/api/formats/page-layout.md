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

### `Staff`

Ein Notensystem: y der obersten und untersten Linie, Linienabstand, linker Rand.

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

### `fixSpaceGlyphs(items)`

Kaputte Leerzeichen in PDFs richten: Manche PDFs (oft aus Word/Pages am Mac) haben Schriften ohne
Zuordnung zu Unicode, dann kommt das Leerzeichen als „!“, „%“, „$“ o. ä. an („Well!I!don’t“).
Erkennung je Schrift: kaum echte Leerzeichen, aber ein Satzzeichen auffällig oft zwischen Wörtern.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `items` | `{text: string, font?: string}[]` | Textstücke (werden geändert) |

**Rückgabe:** `typeof items`

### `repairChordLine(words)`

Akkordzeilen mit einzelnen Lesefehlern richten: Ist mindestens die Hälfte der Wörter einer Zeile ein
Akkord und lässt sich der Rest zu Akkorden lesen, wird er ersetzt (sonst bleibt die Zeile, wie sie ist).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `PlacedWord[]` |  |

**Rückgabe:** `PlacedWord[]`

### `repairTextLine(words)`

Textzeile mit typischem Lesefehler richten: „I“ wird oft als „|“ gelesen („And | know“, „|'m“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `PlacedWord[]` |  |

**Rückgabe:** `PlacedWord[]`

### `isNoiseLine(words)`

Zeichenmüll der Texterkennung, z. B. aus Notenlinien („£3  :  =  ===“, „©  —“): Zeilen, die
überwiegend aus Zeichen ohne Buchstaben oder Ziffern bestehen (Tabulaturen bleiben).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `PlacedWord[]` |  |

**Rückgabe:** `boolean`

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

### `findStaves(dark, lines)`

Notensysteme (5 Linien mit gleichem Abstand) aus dem Anteil dunkler Punkte je Bildzeile finden.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `dark` | `number[]` | je Bildzeile der Anteil dunkler Punkte (0…1) |
| `[lines]` | `number[]` | je Bildzeile der Anteil langer waagerechter Striche (omr.js lineDarkness): wenn angegeben, zählen nur Systeme, deren Linien wirklich Striche sind (nicht eng gesetzter Text) |

**Rückgabe:** `{top: number, bottom: number, s: number}[]`

### `chordBand(staff)`

Bildstreifen über einem System, in dem die Akkorde stehen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `staff` | `{top: number, s: number}` |  |

**Rückgabe:** `{y0: number, y1: number}`

### `bandChords(words, staff)`

Gelesene Wörter aus Akkordstreifen (mehrere Lesungen desselben Streifens) zu einer Akkordzeile:
nur Akkorde, nicht der Notenschlüssel am Anfang, doppelt Gelesenes nur einmal.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `(PlacedWord & {conf?: number})[]` |  |
| `staff` | `Staff` |  |

**Rückgabe:** `PlacedWord[]`

### `joinSyllables(words)`

Silben einer Textzeile zu Wörtern verbinden („Al - most“, „Vir- gin - ia,__“ -> „Almost“, „Virginia,“).
Die Lage der Buchstaben bleibt erhalten (für die Akkorde darüber).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `words` | `PlacedWord[]` |  |

**Rückgabe:** `PlacedWord[]`

### `layoutSheet(lines, systems)`

Notenblatt-Seite setzen: je System die Akkordzeile über jede Textzeile darunter. Mehrere Textzeilen
unter den Systemen sind Strophen: erst alle Systeme mit der ersten Zeile, dann mit der zweiten usw.
Zeilen, die im Streifen oder System liegen (Notenlinien), fallen weg.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `lines` | `PlacedWord[][]` | erkannte Zeilen der Seite |
| `systems` | `{staff: Staff, chords: PlacedWord[]}[]` | von oben nach unten |

**Rückgabe:** `string`

### `splitTitleLine(text)`

Kopfzeile „Titel – Interpret“ (so in Liederbüchern und Ausdrucken üblich) in zwei Zeilen teilen.
Der Einfügen-Dialog liest zwei kurze Zeilen oben als Titel und Interpret; eine Zeile mit Strich
würde er als „Interpret – Titel“ lesen (so bei kopiertem Text aus dem Netz).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |

**Rückgabe:** `string`

### `layoutPages(pages)`

Mehrere Seiten -> ein Text (Seiten durch eine Leerzeile getrennt).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `pages` | `(PlacedWord[][] \| {lines: PlacedWord[][], systems: {staff: Staff, chords: PlacedWord[]}[]})[]` | je Seite die Zeilen; bei Notenblättern mit den Notensystemen (siehe layoutSheet) |

**Rückgabe:** `string`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `dropPageNumbers(lines)` – Zeilen einer Seite ohne Seitenzahl oben oder unten.
- `splitChords(text)` – Zusammengelesene Akkorde („FCF“ aus „F  C  F“) in Akkorde zerlegen – sonst null.
- `splitChordWord(w)` – Wort in seine Akkorde teilen, Lage aus den Buchstabenkanten (sonst gleichmäßig verteilt).
- `repairChord(text)` – Ein Wort, das fast ein Akkord ist, zum Akkord machen – sonst null.
- `charWidth(lines)` – Breite eines Zeichens, geschätzt aus den Textzeilen (Median).
- `setTextLine(words, cw)` – Textzeile setzen: Wörter mit einem Leerzeichen (große Lücken werden breiter, z. B. „Oh   oh“).
- `charIndex(word, x, cw)` – Welcher Buchstabe eines Worts liegt bei x? (Ein Akkord beginnt meist genau am Buchstaben.)
- `columnAt(x, set, cw)` – Spalte in einer gesetzten Textzeile, über der die x-Position liegt (auch links davor: negativ).
- `placeTokens(words, colOf)` – Akkord- bzw. Tab-Zeile an die gegebenen Spalten setzen (nie zwei Zeichen übereinander).
- `layoutBlock(lines, cw, height)` – Zeilen einer Spalte (oder einer einspaltigen Seite) setzen.
