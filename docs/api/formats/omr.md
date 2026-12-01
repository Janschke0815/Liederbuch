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

**Benutzt von:** [`ui/scan-import.js`](../ui/scan-import.md)

## Datentypen

### `Mask`

Schwarz-Weiß-Maske: `data[y * width + x]` ist 1 für dunkel.

### `{{kind: 'note'|'rest'|'bar', x: number, step?: number, len?: number, acc?: string,`

Ein erkanntes Zeichen im System.
  repeat?: string}} OmrSymbol

## Exportiert

### `readStaff(mask, staff, right = mask.width - 1)`

Melodie eines Systems lesen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `mask` | `Mask` |  |
| `staff` | `{top: number, bottom: number, s: number, left: number}` |  |
| `[right]` | `number` | rechter Rand (sonst Bildbreite) |

**Rückgabe:** `{symbols: OmrSymbol[], key: number}` key: Vorzeichen (+ Kreuze, − Bes)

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

Gelesene Systeme -> ABC-Noten (eine Zeile je System), mit Akkorden über den Noten.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `staves` | `{symbols: OmrSymbol[], key: number, chords?: {text: string, x: number}[]}[]` |  |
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
- `removeLines(mask, staff, right, lineY)` – Notenlinien aus einer Kopie der Maske löschen (nur, wo darüber und darunter nichts anschließt).
- `close(mask, x0, y0, x1, y1)` – Kleine weiße Lücken schließen (Scan): erst verdicken, dann verdünnen, je 1 Punkt.
- `components(mask, x0, y0, x1, y1)` – Zusammenhängende dunkle Teile (8er-Nachbarschaft) im Rechteck.
- `verticals(mask, x0, y0, x1, y1, minLen)` – Senkrechte Striche (Hälse, Taktstriche): Spalten mit einem langen dunklen Lauf, zusammengefasst.
