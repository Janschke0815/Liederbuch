# `src/core/chordpro.js`

[← Übersicht](../README.md)

ChordPro-Parser: Text -> Song-Modell. Reine Funktionen, kein DOM.

Song-Modell:

```text
{
  meta: { title, subtitle[], artist[], composer[], album, year, key, capo, tempo, time, ... },
  blocks: [ { kind: null|'verse'|'chorus'|'bridge'|'tab'|'grid'|'part'|<eigener>, label, lines: [Line] } ]
}
```

Line:

```text
  { type: 'lyrics', segments: [{ chord, annotation, harp?, text }], chordsOnly, harpOnly?, src }
    src: Nummer der Zeile im Text (ab 0) – zum Setzen von Akkorden per Antippen (chord-place.js)
    harp: Mundharmonika-Tab wie [*-4] (ältere Form [-4]) statt Akkord; chord = Tab ohne Stern (harp.js)
  { type: 'comment', text, style: 'normal'|'italic'|'box' }
  { type: 'tab', text, chords? }   – Zeile in Tab/Grid-Block, unverändert; besteht sie nur aus Akkorden
                                     (z. B. „G       C“ über dem Tab), stehen sie in chords (tabChordTokens)
  { type: 'abc', text }            – Zeile in einem Notenabschnitt {start_of_abc} (kind 'abc'), unverändert
  { type: 'chorus-ref', label }    – {chorus} = Refrain wiederholen
  { type: 'repeat-start', label } | { type: 'repeat-end' }  – {start_of_repeat: 2×} … {end_of_repeat}
  { type: 'empty' } | { type: 'new-page' } | { type: 'column-break' }
```

**Benutzt:** [`core/chord-shapes.js`](chord-shapes.md), [`core/chords.js`](chords.md), [`core/harp.js`](harp.md)  
**Benutzt von:** [`core/chord-place.js`](chord-place.md), [`core/chord-suggest.js`](chord-suggest.md), [`formats/export-text.js`](../formats/export-text.md), [`formats/paste-import.js`](../formats/paste-import.md), [`live-ui.js`](../live-ui.md), [`play-mode.js`](../play-mode.md), [`print/songbook.js`](../print/songbook.md), [`render/song-view.js`](../render/song-view.md), [`settings-ui.js`](../settings-ui.md), [`storage/repository.js`](../storage/repository.md), [`ui/abc-tap.js`](../ui/abc-tap.md), [`ui/capo-help.js`](../ui/capo-help.md), [`ui/chord-filter.js`](../ui/chord-filter.md), [`ui/chord-tap.js`](../ui/chord-tap.md), [`ui/harp-from-notes.js`](../ui/harp-from-notes.md), [`ui/harp-help.js`](../ui/harp-help.md), [`ui/notes-import.js`](../ui/notes-import.md), [`ui/omr-review.js`](../ui/omr-review.md), [`ui/paste.js`](../ui/paste.md), [`ui/snippets.js`](../ui/snippets.md), [`ui/song.js`](../ui/song.md)

## Exportiert

### `tabChordTokens(text)`

Zeile in einem Tab- oder Grid-Abschnitt, die nur aus Akkorden (und Füllzeichen wie „|“) besteht –
z. B. „G       C       D“ über den Tab-Zeilen. Akkorde dürfen auch in eckigen Klammern stehen („[G]“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` | die Zeile |

**Rückgabe:** `{pos: number, text: string, chord: boolean, open?: string, close?: string}[] | null` Teile mit Spalte (open/close: Klammern um den Akkord im Text); null = keine Akkordzeile

### `layoutTabChords(tokens, name = (c)`

Akkordzeile über einem Tab neu setzen, z. B. transponiert: jeder Teil bleibt in seiner Spalte; wird ein
Akkord länger („G“ → „G#“), rücken nur die folgenden Teile, bis wieder ein Leerzeichen dazwischen ist.
Runde Klammern bleiben sichtbar, eckige nur mit brackets (im ChordPro-Text; angezeigt werden sie nicht).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `tokens` | `{pos: number, text: string, chord: boolean, open?: string, close?: string}[]` | aus tabChordTokens |
| `[name]` | `(chord: string) => string` | Akkordname für die Anzeige |
| `[brackets]` | `boolean` | eckige Klammern mitzählen (Text bleibt ChordPro) |

**Rückgabe:** `{pos: number, text: string, chord: boolean, before: string, after: string}[]` neue Spalte, Akkordname und die Klammern davor/dahinter

### `tabChordText(tokens, name, brackets = false)`

Akkordzeile über einem Tab als Text (z. B. transponiert).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `tokens` | `{pos: number, text: string, chord: boolean}[]` | aus tabChordTokens |
| `[name]` | `(chord: string) => string` |  |
| `[brackets]` | `boolean` | eckige Klammern behalten (für ChordPro-Text) |

**Rückgabe:** `string`

### `fitsColumn(column, mark)`

Gehört ein Akkord bzw. Harp-Tab noch in dieselbe Spalte wie die direkt davor (ohne Text dazwischen)?
Eine Spalte hat höchstens einen Akkord (Anmerkungen [*…] dürfen dazu) und einen Harp-Tab, der Akkord
zuerst: [C][4] ist eine Stelle, [4][-4] oder [4][G] sind zwei.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `column` | `{chord: string, harp?: boolean, annotation?: boolean}[]` | bisherige Marken der Spalte |
| `mark` | `{chord: string, harp?: boolean, annotation?: boolean}` |  |

**Rückgabe:** `boolean`

### `parseLyricsLine(line)`

Eine Textzeile mit [Akkorden] in Segmente zerlegen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `line` | `string` |  |

**Rückgabe:** `{type: 'lyrics', segments: {chord: string|null, annotation: string|null, harp?: string, text: string}[], chordsOnly: boolean}`

### `parseChordPro(src)`

ChordPro-Text in das Song-Modell übersetzen (Aufbau siehe Kopf dieser Datei).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `src` | `string` | der Liedtext |

**Rückgabe:** `{meta: object, blocks: {kind: string|null, label: string, lines: object[]}[]}`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `parseDirective(line)`
- `blockLabel(value)` – Abschnittsname: „Refrain 2“ oder – Schreibweise ab ChordPro 6 – label="Refrain 2".
- `envKind(name)`
