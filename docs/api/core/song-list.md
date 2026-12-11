# `src/core/song-list.js`

[← Übersicht](../README.md)

Liederliste: Sortierung und Erkennen doppelter Lieder.

**Benutzt:** [`core/text.js`](text.md)  
**Benutzt von:** [`core/song-copy.js`](song-copy.md), [`play-mode.js`](../play-mode.md), [`ui/add-songs.js`](../ui/add-songs.md), [`ui/list.js`](../ui/list.md)

## Exportiert

### `SORT_MODES`

`= {`

### `sortSongs(songs, mode = 'title', played = {}, reverse = false, counts = {})`

Lieder sortieren (neues Array).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `songs` |  | Liste aus repo.list() |
| `mode` |  | title \| artist \| updated \| played \| number \| often \| book (Gesamtansicht: nach Liederbuch, darin nach Titel – bookIndex aus storage/all-books.js) |
| `played` |  | Lied-ID -> Zeitpunkt (ISO oder ms) des letzten Spielens |
| `reverse` |  | umgekehrt (Z–A bzw. älteste zuerst); Lieder ohne Titel/Interpret bzw. nie gespielte bleiben am Ende |
| `counts` |  | Lied-ID -> wie oft gespielt (für „Oft gespielt“) |

### `sortDirectionKey(mode, reverse = false)`

Sortierrichtung als Schlüssel für die Sprachdateien (list.dir.…): az/za (Titel, Interpret),
newest/oldest (Datum, Jahr), up/down (Nummer), often/rare (Oft gespielt).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `mode` | `string` | Schlüssel aus SORT_MODES |
| `[reverse]` | `boolean` |  |

**Rückgabe:** `string`

### `sortDirectionLabel(mode, reverse = false)`

Beschriftung der Sortierrichtung auf Deutsch: „A–Z“/„Z–A“ (Titel, Interpret) bzw. „neueste zuerst“/„älteste zuerst“.
Die Oberfläche nimmt sortDirectionKey und die Sprachdateien.

**Rückgabe:** `string`

### `yearNumber(text)`

Jahreszahl aus der Angabe {year:} lesen – erste drei- oder vierstellige Zahl („um 1880“ -> 1880,
„1965/1990“ -> 1965).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[text]` | `string` |  |

**Rückgabe:** `number` NaN, wenn keine Jahreszahl darin steht

### `decadeOf(text)`

Zwischenüberschrift für die Sortierung nach Jahr: das Jahrzehnt („1970er“), ohne Jahr „–“.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[text]` | `string` |  |

**Rückgabe:** `string`

### `playCount(id, counts = {}, played = {})`

Wie oft ein Lied im Spielmodus gespielt wurde. Lieder, die vor der Zählung schon gespielt wurden
(nur „zuletzt gespielt“ bekannt), zählen einmal.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `id` | `string` |  |
| `counts` | `Record<string, number>` |  |
| `[played]` | `Record<string, string>` |  |

### `PLAY_GAP`

`= 60 * 60 * 1000`

Wieder gespielt erst nach dieser Pause – Hin- und Herblättern im Spielmodus zählt nicht mehrfach.

### `countsAsPlay(last, now = Date.now()`

Zählt das Öffnen im Spielmodus als neues Spielen?

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[last]` | `string` | zuletzt gespielt (ISO) |
| `[now]` | `number` |  |

### `listTags(tags = [], { max = 3, active = '' } = {})`

Tags für die rechte Seite eines Listeneintrags: der gewählte Filter-Tag zuerst, dann die übrigen
in ihrer Reihenfolge; höchstens `max` sichtbar, der Rest wird gezählt („+2“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `tags` | `string[]` |  |
| `[opts]` | `{max?: number, active?: string}` |  |

**Rückgabe:** `{shown: string[], more: number}`

### `letterOf(text)`

Anfangsbuchstabe für Zwischenüberschriften der Liste ("#" für Ziffern, Zeichen, leer).

### `songKey(text)`

Titel/Interpret vergleichbar machen: klein, ohne Akzente, Satzzeichen und Klammerzusätze.

### `findDuplicates(songs, { title, artist })`

Vorhandene Lieder mit gleichem Titel (und, falls beide einen haben, gleichem Interpreten).

**Rückgabe:** `object[]` Treffer aus songs

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `sortForward(songs, mode, played, counts = {})`
