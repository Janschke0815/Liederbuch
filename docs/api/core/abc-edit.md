# `src/core/abc-edit.js`

[← Übersicht](../README.md)

Einzelne Noten im ABC-Text ändern (für „Noten antippen“ im Akkord-Modus, ui/abc-tap.js): höher, tiefer, Länge, Punkt, Vorzeichen, Note ↔ Pause, löschen, Note oder Taktstrich danach einfügen. Reine Textlogik: Eingabe ist ein Ausschnitt aus einer Notenzeile (eine Note, wie abcjs sie meldet – mit Akkord "G" und Verzierungen davor, Bindebogen dahinter), Ausgabe der neue Ausschnitt.

**Benutzt:** [`i18n/index.js`](../i18n/index.md)  
**Benutzt von:** [`ui/abc-tap.js`](../ui/abc-tap.md)

## Exportiert

### `parseNote(token)`

Teile einer Note im Ausschnitt (Akkord und Verzierungen davor bleiben unberührt).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `token` | `string` |  |

**Rückgabe:** `{before: string, acc: string, letter: string, octave: string, len: string, after: string}|null`

### `noteStep(letter, octave = '')`

Ton -> Stufe (C4 = 0, D4 = 1 …) und zurück.

### `stepNote(step)`

Stufe -> Ton in ABC-Schreibweise.

### `lenValue(len)`

Längenangabe („“, „3“, „/2“, „3/2“, „//“) als Vielfaches der Grundlänge L.

### `lenText(value)`

Vielfaches der Grundlänge -> Längenangabe.

### `unitLength(abc)`

Grundlänge L aus dem ABC-Kopf (ohne Angabe: 1/8).

### `describeNote(token, unit)`

Beschreibung einer Note für die Anzeige („Fis – Viertelnote“, „H – punktierte halbe Note“, „Achtelpause“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `token` | `string` |  |
| `unit` | `number` | Grundlänge L (z. B. 1/8) |

**Rückgabe:** `string`

### `editNote(token, op, unit = 1 / 8)`

Eine Note ändern.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `token` | `string` | die Note, wie sie im Text steht |
| `op` | `string` | 'up' \| 'down' \| 'len:<Dauer, z. B. 0.25>' \| 'dot' \| 'sharp' \| 'flat' \| 'natural' \| 'rest' |
| `unit` | `number` | Grundlänge L |

**Rückgabe:** `string` neuer Text (unverändert, wenn nichts passt)

### `noteChord(token)`

Akkord über einer Note (oder null).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `token` | `string` |  |

**Rückgabe:** `string|null`

### `setNoteChord(token, chord)`

Akkord über einer Note setzen (null: entfernen). Verzierungen und Anmerkungen bleiben.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `token` | `string` |  |
| `chord` | `string\|null` |  |

**Rückgabe:** `string`

### `copyNote(token)`

Neue Note gleicher Höhe und Länge (ohne Akkord und Verzierungen), zum Einfügen hinter einer Note.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `token` | `string` |  |

**Rückgabe:** `string`
