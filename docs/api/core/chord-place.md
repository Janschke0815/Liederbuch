# `src/core/chord-place.js`

[← Übersicht](../README.md)

Akkorde per Antippen setzen: eine Stelle im sichtbaren Liedtext (Zeile + Spalte) wird in den ChordPro-Text übersetzt. Reine Funktionen, kein DOM (getestet in tests/chord-place.test.js).

Zeile = Nummer der Textzeile (ab 0, wie line.src aus dem Parser), Spalte = Zeichen im sichtbaren Text dieser Zeile, also ohne [Akkorde]. Spalte 3 in „Oh my [C]darling“ ist das „m“; ein Akkord „an Spalte 6“ steht vor dem „d“ von „darling“.

**Benutzt:** [`core/chordpro.js`](chordpro.md), [`core/harp.js`](harp.md)  
**Benutzt von:** [`core/chord-suggest.js`](chord-suggest.md), [`ui/abc-tap.js`](../ui/abc-tap.md), [`ui/chord-tap.js`](../ui/chord-tap.md)

## Exportiert

### `visibleColumns(raw)`

Sichtbarer Text einer Zeile und wo jedes sichtbare Zeichen im Rohtext steht.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `raw` | `string` | Zeile mit [Akkorden] |

**Rückgabe:** `{text: string, toRaw: number[]}` toRaw[i] = Index im Rohtext; toRaw[text.length] = Zeilenende

### `chordAt(text, line, col)`

Akkord an einer Stelle (oder null).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeilennummer (ab 0) |
| `col` | `number` | Spalte im sichtbaren Text |

### `setChordAt(text, line, col, chord)`

Akkord an eine Stelle setzen; ein vorhandener Akkord dort wird ersetzt. Vor einem Mundharmonika-Tab
an derselben Stelle eingefügt ([C][4]Text).

**Rückgabe:** `string` neuer Text

### `removeChordAt(text, line, col)`

Akkord an einer Stelle entfernen (sonst unverändert).

### `harpAt(text, line, col)`

Mundharmonika-Tab an einer Stelle (oder null), z. B. „-4“.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeilennummer (ab 0) |
| `col` | `number` | Spalte im sichtbaren Text |

**Rückgabe:** `string|null`

### `setHarpAt(text, line, col, harp)`

Mundharmonika-Tab an eine Stelle setzen; ein vorhandener dort wird ersetzt. Ein Akkord an derselben
Stelle bleibt davor ([C][4]Text).

**Rückgabe:** `string` neuer Text

### `removeHarpAt(text, line, col)`

Mundharmonika-Tab an einer Stelle entfernen (sonst unverändert).

### `songHarps(text)`

Alle Mundharmonika-Tabs des Liedes, jeder einmal, in der Reihenfolge ihres ersten Vorkommens.

**Rückgabe:** `string[]`

### `marksOnly(text, line)`

Steht in der Zeile nur Akkorde bzw. Harp-Tabs, kein Liedtext (z. B. ein Intro)?

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeilennummer (ab 0) |

**Rückgabe:** `boolean`

### `markColumns(text, line)`

Stellen einer Zeile, an denen Akkorde oder Harp-Tabs stehen (sichtbare Spalten, aufsteigend, jede einmal) –
in Zeilen ohne Text die „Stellen“ eines Intros.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeilennummer (ab 0) |

**Rückgabe:** `number[]`

### `padLine(text, line, where)`

Zeile ohne Text vorn bzw. hinten um ein Leerzeichen verlängern – Platz für eine neue Stelle.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeilennummer (ab 0) |
| `where` | `'start'\|'end'` |  |

**Rückgabe:** `string`

### `snapColumn(text, line, col)`

Getippte Spalte am Anfang des Wortes bzw. der Silbe einrasten: Ein Tipp irgendwo auf „sweet“ setzt den
Akkord vor das „s“; bei „Gas-o-line“ vor die getippte Silbe. Steht im Wort vor der getippten Stelle
schon ein Akkord (z. B. „A[G]mazing“), rastet die Spalte dort ein – so wird er ausgewählt statt
daneben ein zweiter gesetzt. Ein Tipp auf ein Leerzeichen springt zum nächsten Wort.

**Rückgabe:** `number` Spalte

### `songChords(text)`

Alle Gitarren-Akkorde des Liedes, jeder einmal, in der Reihenfolge ihres ersten Vorkommens.

**Rückgabe:** `string[]`

### `moveMarkAt(text, line, col, kind, toLine, toCol, { swap = false } = {})`

Akkord bzw. Harp-Tab an einer Stelle an eine andere verschieben. Steht am Ziel schon einer derselben Art,
wird er ersetzt – mit swap tauschen die beiden die Plätze (◀ ▶: nichts geht verloren).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeile der Klammer |
| `col` | `number` | Spalte der Klammer im sichtbaren Text |
| `kind` | `'chord'\|'harp'` |  |
| `toLine` | `number` | Zielzeile |
| `toCol` | `number` | Zielspalte |
| `[opts]` | `{swap?: boolean}` |  |

**Rückgabe:** `string` neuer Text (unverändert, wenn dort nichts steht)

### `replaceLineText(text, line, newText)`

Text einer Zeile ändern, Akkorde und Harp-Tabs bleiben an ihren Buchstaben: Aus „Oh my [C]darling“ wird
mit „Oh my dear darling“ „Oh my dear [C]darling“. Wird das Wort unter einer Klammer ersetzt, steht sie am
Anfang des neuen Textes („[C]darling“ -> „[C]honey“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | ganzer ChordPro-Text |
| `line` | `number` | Zeilennummer (ab 0) |
| `newText` | `string` | neuer sichtbarer Text der Zeile (ohne Klammern) |

**Rückgabe:** `string`

### `mapColumn(before, after, col)`

Wo steht eine Spalte nach einer Textänderung? Gleiche Regel wie bei den Klammern in replaceLineText.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `before` | `string` | alter sichtbarer Text |
| `after` | `string` | neuer sichtbarer Text |
| `col` | `number` |  |

**Rückgabe:** `number`

### `insertLine(text, line, content)`

Neue Zeile einfügen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |
| `line` | `number` | an dieser Stelle (die bisherige Zeile rückt nach unten) |
| `content` | `string` | Inhalt (ChordPro) |

### `deleteLine(text, line)`

Eine Zeile löschen.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `slot(raw, col)` – Rohtext-Bereich zwischen sichtbarem Zeichen col−1 und col – dort stehen die Klammern „an Spalte col“.
- `chordBracket(raw, from, to)` – Gitarren-Akkord-Klammer im Bereich (keine Anmerkung [*…], kein Mundharmonika-Tab).
- `harpBracket(raw, from, to)` – Mundharmonika-Tab-Klammer im Bereich.
- `chordColumns(raw)` – Sichtbare Spalten, an denen ein Gitarren-Akkord steht.
- `keptChars(a, b)` – Welche Zeichen von a in b erhalten bleiben: Index in a -> Index in b (oder -1). Gleicher Anfang und gleiches
- `lcsMap(a, b)` – Längste gemeinsame Folge zweier Texte: Index in a -> Index in b (oder -1).
- `columnMapper(before, after)` – Abbildung Spalte im alten Text -> Spalte im neuen (siehe replaceLineText).
