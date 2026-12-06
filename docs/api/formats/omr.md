# `src/formats/omr.js`

[← Übersicht](../README.md)

Notenerkennung (einfach): aus dem Bild eines Notensystems die Melodie als ABC-Notation lesen. Gedacht für Liederbuch-Blätter: eine Stimme im Violinschlüssel, sauber gedruckt. Reine Logik auf einer Schwarz-Weiß-Maske, kein DOM (die Maske baut scan-import.js aus dem Bild).

Ablauf je System (Staff aus page-layout.js findStaves):

```text
  1. Lage der fünf Linien je Bildstreifen genau bestimmen (Scans sind leicht schief) und die Linien
     herausrechnen – nur dort, wo nichts darüber und darunter anschließt.
  2. Senkrechte Striche finden: Notenhälse und Taktstriche.
  3. Notenköpfe suchen (gefüllt: dichte Fläche in Kopfgröße; hohl: Ring mit leerer Mitte).
  4. Zu jedem Kopf: Hals, Fähnchen bzw. Balken am Halsende (Achtel, Sechzehntel), Punkt, Vorzeichen.
  5. Übrige Teile im System: Pausen; am Anfang Schlüssel, Tonart, Taktart.
  6. Tonhöhe aus der Lage zu den Linien, Dauer aus Kopf/Hals/Fähnchen -> ABC.
```

Das Ergebnis ist ein Vorschlag: Rhythmus und Vorzeichen prüft man in der Vorschau nach.

**Benutzt von:** [`ui/omr-review.js`](../ui/omr-review.md), [`ui/scan-import.js`](../ui/scan-import.md)

## Datentypen

### `Mask`

Schwarz-Weiß-Maske: `data[y * width + x]` ist 1 für dunkel.

### `{{kind: 'note'|'rest'|'bar', x: number, step?: number, len?: number, acc?: string,`

Ein erkanntes Zeichen im System.
  repeat?: string}} OmrSymbol

## Exportiert

### `topAt(staff, x)`

Oberste Linie eines Systems an der Stelle x. Auf Fotos ist ein System schräg oder gewölbt; dann
trägt es die Lage je Streifen (`path`: [x, y] von links nach rechts), sonst gilt `top`.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `staff` | `{top: number, path?: number[][]}` |  |
| `x` | `number` |  |

**Rückgabe:** `number`

### `binarize(gray, W, H)`

Graubild -> Schwarz-Weiß-Maske, angepasst an ungleichmäßiges Licht (Fotos): dunkel ist, was deutlich
dunkler ist als seine Umgebung.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `gray` | `Uint8Array\|Uint8ClampedArray` | Helligkeit je Punkt (0…255), zeilenweise |
| `W` | `number` |  |
| `H` | `number` |  |

**Rückgabe:** `Mask`

### `findStaffPaths(mask)`

Notensysteme auch auf schrägen oder gewölbten Fotos finden: die Seite in senkrechte Streifen teilen,
in jedem Streifen Systeme suchen und von Streifen zu Streifen verbinden.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `mask` | `Mask` |  |

**Rückgabe:** `{top: number, bottom: number, s: number, left: number, right: number, path: number[][]}[]`

### `groupStaves(mask, staves)`

Systeme zu Gruppen bündeln, die zusammen gespielt werden (mehrstimmiger Satz): Ein Taktstrich oder die
Klammer am Anfang reicht über die Lücke zum nächsten System. Liefert je Gruppe die Nummern der Systeme.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `mask` | `Mask` |  |
| `staves` | `{top: number, bottom: number, s: number, left: number, right: number, path?: number[][]}[]` |  |

**Rückgabe:** `number[][]`

### `readStaff(mask, staff, right = mask.width - 1)`

Melodie eines Systems lesen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `mask` | `Mask` |  |
| `staff` | `{top: number, bottom: number, s: number, left: number, path?: number[][], minY?: number, maxY?: number}` | path: Lage je Streifen (Foto, siehe findStaffPaths); minY/maxY: nicht darüber hinaus suchen (Nachbarsysteme im mehrstimmigen Satz) |
| `[right]` | `number` | rechter Rand (sonst Bildbreite) |

**Rückgabe:** `{symbols: OmrSymbol[], key: number}` key: Vorzeichen (+ Kreuze, − Bes)

### `clefShift(clef)`

Verschiebung der Stufen je Schlüssel (für Tonnamen in der Prüfansicht): Stufe + clefShift = Stufe im
Violinschlüssel.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `clef` | `string` | treble, alto oder bass |

**Rückgabe:** `number`

### `abcLyrics(symbols, words, s = 10)`

Liedtext unter einer Notenzeile den Noten zuordnen -> ABC-Liedtextzeile (`w:`). Jede Silbe gehört zur
nächsten Note darüber; Silben eines Wortes („a - ris - ing“) werden mit „-“ verbunden, Noten ohne Silbe
(übergebundene Noten, Melismen) bekommen „*“. Strophennummern („1.“) und „Refrain:“ fallen weg.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `symbols` | `OmrSymbol[]` | Zeichen der Notenzeile |
| `words` | `{text: string, x0: number, x1: number}[]` | erkannte Wörter einer Textzeile darunter |
| `s` | `number` | Linienabstand (für die Nähe) |

**Rückgabe:** `string` Inhalt der w:-Zeile (ohne „w:“), leer, wenn nichts passt

### `alignVoices(staves)`

Mehrstimmig: Takte der Stimmen eines Systems untereinander bringen. Taktstriche laufen durch das ganze
System – darum gelten für alle Stimmen dieselben (aus allen Stimmen zusammengetragen). Ist ein Takt in
einer Stimme kürzer als in den anderen (Lesefehler), wird er mit einer unsichtbaren Pause aufgefüllt
(`pads`: Ziel-Länge je Takt), damit die folgenden Takte nicht verrutschen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `staves` | `object[]` | gewählte Notenzeilen in Lesereihenfolge (`voice`, `group`, `s`) |

**Rückgabe:** `object[]` Kopien mit neuen `symbols` und `pads`

### `stepToAbc(step)`

Stufe im Violinschlüssel (0 = unterste Linie E4, 1 = F4 …) als ABC-Ton („E“, „c“, „d'“, „B,“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `step` | `number` |  |

**Rückgabe:** `string`

### `lenToAbc(len)`

Dauer in Achteln (L:1/8) als ABC-Zusatz („“, „2“, „3“, „/2“, „3/2“).

### `guessMeter(sums)`

Taktart schätzen: häufigste Summe der vollständigen Takte (in Achteln).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `sums` | `number[]` |  |

**Rückgabe:** `string`

### `toAbc(staves, opts = {})`

Gelesene Notenzeilen -> ABC-Noten, mit Akkorden über den Noten. Eine Stimme: eine Zeile je Notenzeile.
Mehrere Stimmen (mehrstimmiger Satz, `voice` je Notenzeile): übliches ABC mit `V:1`, `V:2` …, System für
System. `clef` (treble, alto, bass) bestimmt die Tonhöhen und den Schlüssel der Stimme.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `staves` | `{symbols: OmrSymbol[], key: number, chords?: {text: string, x: number}[], voice?: number, clef?: string, lyrics?: {text: string, x0: number, x1: number}[][], s?: number}[]` | lyrics: erkannte Textzeilen unter der Notenzeile (Strophen), werden w:-Zeilen (siehe abcLyrics) in Lesereihenfolge (je System die gewählten Stimmen von oben nach unten) |
| `[opts]` | `{title?: string, minor?: boolean}` |  |

**Rückgabe:** `string` ABC ohne {start_of_abc}

### `lineDarkness(mask)`

Je Bildzeile der Anteil dunkler Punkte, die zu langen waagerechten Strichen gehören (für findStaves):
Notenlinien zählen, Text kaum.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `mask` | `Mask` |  |

**Rückgabe:** `number[]`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `integral(mask, x0, y0, x1, y1)` – Summenbild für schnelle Dichte in Rechtecken.
- `lineModel(mask, staff, right)` – Genaue Lage der fünf Linien je Streifen (für schiefe Scans): liefert y(x, k) für Linie k (0 = oben).
- `staffCandidates(profile, threshold)` – Fünf Linien mit gleichem Abstand in einem Helligkeitsprofil (Anteil dunkel je Bildzeile).
- `removeLines(mask, staff, right, lineY)` – Notenlinien aus einer Kopie der Maske löschen (nur, wo darüber und darunter nichts anschließt).
- `close(mask, x0, y0, x1, y1)` – Kleine weiße Lücken schließen (Scan): erst verdicken, dann verdünnen, je 1 Punkt.
- `components(mask, x0, y0, x1, y1)` – Zusammenhängende dunkle Teile (8er-Nachbarschaft) im Rechteck.
- `verticals(mask, x0, y0, x1, y1, minLen)` – Senkrechte Striche (Hälse, Taktstriche): Spalten mit einem langen dunklen Lauf, zusammengefasst.
- `detectClef(clean, staff, x0, lineY)` – Schlüssel am Zeilenanfang: Violinschlüssel ragt weit über und unter das System, Bassschlüssel sitzt oben
