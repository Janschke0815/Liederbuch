# `src/core/chord-shapes.js`

[← Übersicht](../README.md)

Gitarrengriffe (Standardstimmung EADGBE) für Griffbilder und die Capo-Hilfe; Ukulele-Griffe (GCEA) werden aus den Tönen des Akkords gesucht.

Ein Griff: frets = 6 Werte von tiefer E- bis hoher e-Saite; -1 = nicht anschlagen, 0 = leer. Bekannte offene Griffe stehen in OPEN; alles andere wird aus den verschiebbaren Barré-Formen (E-Form: Grundton auf der 6. Saite, A-Form: auf der 5. Saite) berechnet.

**Benutzt:** [`core/chords.js`](chords.md)  
**Benutzt von:** [`core/capo.js`](capo.md), [`core/chordpro.js`](chordpro.md), [`core/playable.js`](playable.md), [`render/chord-diagram.js`](../render/chord-diagram.md), [`ui/capo-help.js`](../ui/capo-help.md)

## Exportiert

### `chordType(quality)`

Akkordtyp vereinheitlichen; null = (noch) kein Griff bekannt.

### `chordShape(name)`

Griff zu einem Akkordnamen (Bass bei Slash-Akkorden wird ignoriert).

**Rückgabe:** `{frets: number[], open: boolean} | null`

### `isEasyChord(name)`

Ist der Griff ohne Barré zu spielen? (Slash-Bass zählt nicht)

### `CHORD_TONES`

`= {`

Töne eines Akkordtyps als Halbtöne über dem Grundton (die Quinte darf bei vier Saiten fehlen).

### `ukuleleShape(name)`

Ukulele-Griff (Stimmung GCEA): alle vier Saiten klingen; gesucht wird der Griff mit allen Tönen des
Akkords (bei mehr als vier Tönen ohne Quinte), möglichst tiefen Bünden und kleiner Spannweite.

**Rückgabe:** `{frets: number[], open: boolean} | null` frets: von der g- zur a-Saite

### `instrumentShape(name, instrument = 'guitar')`

Griff für ein Instrument.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `name` | `string` |  |
| `[instrument]` | `'guitar'\|'ukulele'` |  |

### `parseDefine(value)`

Eigener Griff aus dem Lied: {define: Am base-fret 1 frets x 0 2 2 1 0} (ChordPro), auch die ältere Form
{define: Am 1 x 0 2 2 1 0} oder ohne base-fret. Bünde zählen ab base-fret (1 = erster Bund); x/X/N/-1 =
nicht anschlagen, 0 = leer. Fingerangaben (fingers …) werden überlesen. 6 Werte = Gitarre, 4 = Ukulele.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `value` | `string` | Inhalt hinter „define:“ |

**Rückgabe:** `{name: string, frets: number[]} | null` frets absolut wie bei chordShape

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `place(shape, r)`
- `span(frets)` – Spannweite eines Griffs in Bünden (gegriffene Saiten).
- `ukeSearch(tones, maxFret, maxSpan)` – Bester Ukulele-Griff mit allen Tönen: wenig Bünde, kleine Spannweite.
