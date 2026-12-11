# `src/render/song-view.js`

[← Übersicht](../README.md)

Song-Modell -> DOM. Wird für Vorschau und später für den Druck verwendet.

Akkorde stehen über der richtigen Silbe, ohne Monospace: jedes Akkord-Segment ist ein inline-block aus Akkord (oben) und dem ersten Wort darunter. Der restliche Text des Segments läuft als normaler Text weiter, damit lange Zeilen umbrechen können.

**Benutzt:** [`core/abc.js`](../core/abc.md), [`core/chordpro.js`](../core/chordpro.md), [`core/chords.js`](../core/chords.md), [`core/harp.js`](../core/harp.md), [`core/playable.js`](../core/playable.md), [`core/repeat.js`](../core/repeat.md), [`core/song-order.js`](../core/song-order.md), [`i18n/index.js`](../i18n/index.md), [`render/chord-diagram.js`](chord-diagram.md)  
**Benutzt von:** [`play-mode.js`](../play-mode.md), [`print/songbook.js`](../print/songbook.md), [`settings-ui.js`](../settings-ui.md), [`ui/abc-tap.js`](../ui/abc-tap.md), [`ui/capo-help.js`](../ui/capo-help.md), [`ui/chord-filter.js`](../ui/chord-filter.md), [`ui/chord-tap.js`](../ui/chord-tap.md), [`ui/harp-from-notes.js`](../ui/harp-from-notes.md), [`ui/harp-help.js`](../ui/harp-help.md), [`ui/notes-import.js`](../ui/notes-import.md), [`ui/omr-review.js`](../ui/omr-review.md), [`ui/paste.js`](../ui/paste.md), [`ui/song.js`](../ui/song.md)

## Exportiert

### `usedChords(song)`

Alle Akkordnamen des Liedes in Reihenfolge des ersten Auftretens (ohne Anmerkungen, mit denen über Tabs).

### `songKey(song, opts = {})`

Klingende Tonart nach Transposition: {key:} oder ersatzweise der erste Akkord.

**Rückgabe:** `{key: string, guessed: boolean} | null`

### `chordNamer(song, opts = {})`

Wie ein Akkord angezeigt wird (transponiert, ♯/♭) – genau wie in renderSong.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `object` | Ergebnis von parseChordPro |
| `[opts]` | `{transpose?: number, accidentals?: string}` |  |

**Rückgabe:** `(chord: string) => string`

### `chordWriter(song, opts = {})`

Umkehrung zu chordNamer: ein angezeigter (transponierter) Akkord so, wie er in den Text gehört –
zurücktransponiert, in der Schreibweise der Originaltonart.

**Rückgabe:** `(chord: string) => string`

### `safeLink(text)`

Nur http(s)-Links (kein javascript: o. Ä.); ohne Schema wird https angenommen.

### `renderSong(song, opts = {})`

Ein Lied als HTML darstellen (Vorschau, Spielmodus, Druck).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `object` | Ergebnis von parseChordPro |
| `[opts]` | `{transpose?: number, accidentals?: 'auto'\|'sharp'\|'flat', expandChorus?: boolean, harp?: {harp: string, map: Map<string, string\|null>\|null}\|null}` | harp: Harp-Hilfe (core/harp-transpose.js harpView) – Harp im Kopf, ggf. umgeschriebene Tabs expandChorus: {chorus} schreibt den letzten Refrain noch einmal ganz aus (sonst nur „→ Refrain“, z. B. im Druck) arrange: Abschnitte im Ablauf ({meta: order …}) zeigen, Wiederholungen ausgeschrieben diagrams: Griffbilder – {instrument: 'guitar'\|'ukulele', leftHanded, hide: Set bekannter Griffe (chordKey)} |

**Rückgabe:** `HTMLElement`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `el(tag, className, text)`
- `transposeKey(key, steps, useFlats)`
- `splitFirstWord(text)` – Teilt "darling, Clementine" in ["darling, ", "Clementine"] – erstes Wort inkl. Leerzeichen.
- `takeLineRepeat(line)` – Wiederholungsangabe am Zeilenende abtrennen.
- `makeRepeatScope(node, kind, times)` – Wiederholungsklammer: umschließt genau das, was wiederholt wird (Zeile, Zeilengruppe
- `renderLyricsLine(original, chordName)`
- `harpSpan(raw, map)` – Mundharmonika-Tab: wird nie transponiert (mehrere Löcher als „(7 8)“). Mit map (Harp-Hilfe, Weg B)
- `chordSpan(s, chordName)` – Akkord, Anmerkung oder Mundharmonika-Tab über dem Text.
- `markRow(cls, items, chordName)` – Eine Reihe über dem Text (Akkorde bzw. Harp-Tabs); leer behält sie ihre Höhe, damit die Reihen fluchten.
- `markColumn(items, chordName)` – Spalte einer Zeile ohne Text: Akkord- und Harp-Reihe an einer Stelle (wie über einer Silbe).
- `renderLyricsLineBody(line, chordName)`
- `renderTabChords(tokens, chordName)` – Akkordzeile über einem Tab bzw. im Grid: Akkorde in ihrer Spalte (transponiert), in Akkordfarbe.
- `renderLine(line, chordName)`
- `renderAbcBlock(section, block, chordName, ctx)` – Notenabschnitt: nur ein Platzhalter mit dem (vervollständigten) ABC-Text. Gezeichnet wird er
- `chorusAgain(ref, chordName, ctx)` – {chorus} ausgeschrieben: der letzte Refrain noch einmal ganz (Vorschau, Spielmodus). Name aus dem
- `renderBlock(block, chordName, ctx = {})`
- `firstChord(song)`
