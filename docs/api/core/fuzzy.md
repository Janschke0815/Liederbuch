# `src/core/fuzzy.js`

[← Übersicht](../README.md)

Fehlertolerante Suche: findet „Amazng Grase“, „Haleluja“ oder „Bohemien Rapsody“ trotzdem. Jedes Suchwort darf je nach Länge ein bis zwei Tippfehler haben (Buchstabe falsch, fehlt, zu viel oder zwei vertauscht); kurze Wörter müssen stimmen. Ein Suchwort darf auch der Anfang eines Wortes sein (man tippt noch). Reine Logik, kein DOM; Texte vorher mit foldText vereinfachen.

**Benutzt von:** [`storage/repository.js`](../storage/repository.md)

## Exportiert

### `tolerance(length)`

Wie viele Tippfehler ein Suchwort dieser Länge haben darf.

### `editDistance(a, b, max = Infinity)`

Abstand zweier Wörter (Damerau-Levenshtein, vertauschte Nachbarn zählen 1); bricht ab, sobald er
über max liegt (dann max + 1).

### `wordDistance(query, word, max = tolerance(query.length)`

Wie weit liegt ein Suchwort von einem Wort im Text entfernt? Auch gegen den Anfang des Wortes
(man tippt noch: „amazi“ trifft „amazing“). Liefert max + 1, wenn es nicht passt.

### `fuzzyScore(queryWords, words)`

Passt die Suche ungefähr zu diesen Wörtern? Jedes Suchwort muss in der Nähe eines Wortes liegen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `queryWords` | `string[]` | vereinfachte Suchwörter |
| `words` | `string[]` | vereinfachte Wörter des Liedes (Titel, Interpret, Tags, erste Zeile) |

**Rückgabe:** `number|null` Summe der Tippfehler (kleiner = besser) oder null, wenn ein Wort nicht passt

### `fuzzyWords(text)`

Text in Wörter für fuzzyScore zerlegen (Text schon vereinfacht).

### `deepTolerance(length)`

Erlaubte Tippfehler je Wortlänge in der gründlichen Suche.

### `phonetic(word)`

Wort nach Klang vereinfacht (deutsch und englisch grob): „Rhapsody“ und „Rapsodie“, „Phantom“ und
„Fantom“, „Walzer“ und „Valser“ werden gleich. Wort schon mit foldText vereinfacht.

### `withPairs(words)`

Wörter eines Liedkopfs (Titel, Interpret …) plus je zwei zusammengeschrieben („countryroads“).

### `class DeepMatcher`

Vergleicht die Suchwörter der gründlichen Suche mit Liedern; merkt sich jeden Wortvergleich.

#### `new DeepMatcher(queryWords)`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `queryWords` | `string[]` | vereinfachte Suchwörter |

#### `score({ head, body })`

Wie gut passt ein Lied? Kleiner = besser, null = gar nicht.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `{head: string[], body: string[]}` | head: Titel, Interpret, Tags, erste Zeile (mit withPairs); body: Liedtext |
