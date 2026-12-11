# `src/render/chord-diagram.js`

[← Übersicht](../README.md)

Griffbild als SVG: 6 Saiten (Ukulele 4), 4–5 Bünde, ○ leer, × nicht anschlagen, Barré als Balken. Für Linkshänder gespiegelt: die tiefe Saite steht rechts.

**Benutzt:** [`core/chord-shapes.js`](../core/chord-shapes.md)  
**Benutzt von:** [`render/song-view.js`](song-view.md)

## Exportiert

### `chordDiagram(name, { instrument = 'guitar', leftHanded = false, defined = null } = {})`

Griffbild (SVG) für einen Akkord, oder null, wenn kein Griff bekannt ist.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `name` | `string` |  |
| `[opts]` | `{instrument?: 'guitar'\|'ukulele', leftHanded?: boolean, defined?: number[]}` | defined: eigener Griff aus dem Lied ({define:}) – gilt, wenn er zum Instrument passt (6 bzw. 4 Saiten) |

**Rückgabe:** `HTMLElement | null`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `findBarre(frets)` – Barré: tiefster gegriffener Bund über mehrere Saiten, durchgehend greifbar.
