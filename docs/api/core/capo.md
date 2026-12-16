# `src/core/capo.js`

[← Übersicht](../README.md)

Capo-Hilfe: In welchem Bund liegt das Lied mit möglichst einfachen Griffen?

**Benutzt:** [`core/chord-shapes.js`](chord-shapes.md), [`core/chords.js`](chords.md)  
**Benutzt von:** [`ui/capo-help.js`](../ui/capo-help.md), [`ui/harp-help.js`](../ui/harp-help.md)

## Exportiert

### `capoOptions(sounding, { maxCapo = 7 } = {})`

Capo-Lagen vorschlagen, in denen das Lied gleich klingt, aber mit möglichst einfachen Griffen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `sounding` | `string[]` | klingende Akkorde (ohne Capo gespielt) |
| `[opts]` | `{maxCapo?: number}` |  |

**Rückgabe:** `{capo: number, chords: string[], easy: number, total: number}[]` bester Vorschlag zuerst

### `moveCapo(capo, shift, maxCapo = 9)`

Neuer Capo, wenn das ganze Lied um `shift` Halbtöne wandern soll, die Griffe aber bleiben
(z. B. für eine andere Mundharmonika). Notfalls eine Oktave tiefer oder höher.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `capo` | `number` | bisheriger Capo (0 = ohne) |
| `shift` | `number` | Halbtöne, um die das Lied wandert |
| `[maxCapo]` | `number` | höchster sinnvoller Bund |

**Rückgabe:** `number | null` null: kein sinnvoller Bund

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `preferFlats(chord, capo)` – Griffe wie Bb/Eb lesen sich für Gitarristen besser als A#/D#
