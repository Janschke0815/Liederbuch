# `src/core/song-order.js`

[← Übersicht](../README.md)

Ablauf eines Liedes ({meta: order S1 R S2 R B R}): die Abschnitte stehen nur einmal im Text, Vorschau und Spielmodus zeigen sie in dieser Reihenfolge (Wiederholungen ausgeschrieben). Reine Funktionen, kein DOM.

Kürzel: S1, S2 … (auch V1, Strophe1) = 1., 2. Strophe; R / R2 (auch C, Refrain, Chorus) = Refrain; B (Bridge) = Bridge; sonst der Name eines Abschnitts ohne Leerzeichen, z. B. „Intro“ oder „Solo“.

**Benutzt:** [`core/repeat.js`](repeat.md)  
**Benutzt von:** [`render/song-view.js`](../render/song-view.md)

## Exportiert

### `orderTokens(text)`

Kürzel des Ablaufs („S1 R S2 R“, auch mit Kommas).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |

**Rückgabe:** `string[]`

### `findBlock(blocks, token)`

Abschnitt zu einem Kürzel.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `blocks` | `object[]` | song.blocks |
| `token` | `string` |  |

**Rückgabe:** `object | null`

### `arrangeSong(song, text)`

Abschnitte im gewünschten Ablauf.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `{blocks: object[]}` | Ergebnis von parseChordPro |
| `text` | `string` | z. B. „S1 R S2 R B R“ |

**Rückgabe:** `{blocks: {block: object, again: boolean}[], missing: string[]} | null` null: kein Ablauf angegeben oder kein Kürzel passt (dann bleibt das Lied, wie es geschrieben ist); again: der Abschnitt kam vorher schon einmal
