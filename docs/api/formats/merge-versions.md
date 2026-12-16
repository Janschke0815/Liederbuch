# `src/formats/merge-versions.js`

[← Übersicht](../README.md)

Zwei Fassungen eines Liedes zusammenführen: eine mit Gitarren-Akkorden, eine mit Harp-Tabs (z. B. von Ultimate Guitar und von harptabs.com). Beide sind schon ChordPro (siehe paste-import.js). Reine Funktionen, kein DOM.

So geht es:

```text
  1. Aus der Akkord-Fassung zählen nur die Akkorde, aus der Harp-Fassung nur die Harp-Tabs.
  2. Grundlage ist die Fassung mit mehr Liedzeilen; die Zeilen der anderen werden ihr zugeordnet
     (gleicher oder ähnlicher Text, in derselben Reihenfolge).
  3. Zugeordnete Zeilen: Akkorde und Tabs stehen danach über denselben Silben. Alle Klammern rasten auf
     Silbenanfänge ein (kopierte Lieder stehen oft eine Spalte daneben), Harp-Tabs je auf eine eigene Silbe.
  4. Zeilen ohne Gegenstück (z. B. Strophe 3 gibt es nur in einer Fassung): Die fehlenden Akkorde bzw.
     Tabs kommen nach dem Schema einer passenden Strophe dazu – gleiche Zeile, gleiche Silbe.
  5. Reine Spielteile der anderen Fassung (z. B. „Intro“ nur mit Tabs) werden an ihrer Stelle eingefügt.
```

**Benutzt:** [`core/harp.js`](../core/harp.md)  
**Benutzt von:** [`core/chord-suggest.js`](../core/chord-suggest.md), [`ui/paste.js`](../ui/paste.md)

## Exportiert

### `splitMarks(line)`

Eine ChordPro-Zeile zerlegen: Text ohne Klammern und die Klammern mit ihrer Stelle im Text.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `line` | `string` |  |

**Rückgabe:** `{lyric: string, marks: {pos: number, text: string}[]}`

### `joinMarks(lyric, marks)`

Text und Klammern wieder zu einer Zeile zusammensetzen. Stehen mehrere an derselben Stelle, kommen
Akkorde vor Harp-Tabs (so zeigt die App sie über- bzw. nebeneinander an).

### `syllableStarts(text)`

Wo beginnen die Silben einer Zeile? Grob nach Vokalgruppen geschätzt – genau genug, um Akkorde oder
Tabs aus einer Strophe in die nächste zu übertragen (gleiche Silbe, gleicher Ton).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |

**Rückgabe:** `number[]` Stellen im Text

### `transferMarks(fromLyric, marks, toLyric)`

Klammern von einer Zeile auf eine andere übertragen – gleiche Silbe. Am Zeilenende stehende
(nach dem letzten Wort) bleiben am Ende.

### `snapMarks(lyric, marks)`

Klammern auf Silbenanfänge setzen. In kopierten Liedern stehen Akkorde und Tabs oft eine Spalte neben der
Silbe („c[C]avern“, „daug[-4]hter“) – das wird hier gerichtet:
  - Akkorde: über einem Buchstaben an den Anfang seiner Silbe, über Leerzeichen oder Satzzeichen an die
    nächste Silbe; hinter dem Text bleibt hinten.
  - Harp-Tabs: in ihrer Reihenfolge je auf eine eigene Silbe, so nah wie möglich an der alten Stelle
    (ein Ton gehört meist zu einer Silbe). Gibt es mehr Töne als Silben, wie Akkorde.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `lyric` | `string` |  |
| `marks` | `{pos: number, text: string}[]` | Klammern einer Art |

### `lineSimilarity(x, y)`

Wie ähnlich sind zwei Liedzeilen? 0 … 1 (Anteil gleicher Wörter in gleicher Reihenfolge).

### `countMarks(cp)`

Wie viele Akkorde bzw. Harp-Tabs stehen in einem ChordPro-Text?

### `mergeVersions(chordCp, harpCp)`

Akkord- und Harp-Fassung eines Liedes zusammenführen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `chordCp` | `string` | ChordPro mit Gitarren-Akkorden |
| `harpCp` | `string` | ChordPro mit Harp-Tabs |

**Rückgabe:** `{chordpro: string, base: 'chords'|'harp', matched: number, filled: string[], missing: number}` base: welche Fassung den Text vorgibt; matched: zugeordnete Zeilen; filled: Strophen, die nach dem Schema einer anderen ergänzt wurden; missing: Zeilen, für die es kein Schema gab

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `directive(line)` – Name einer Direktive (Kurzformen ausgeschrieben) oder null.
- `syllableAt(starts, pos)` – Index der Silbe, zu der eine Stelle gehört (nächster Silbenanfang).
- `analyze(cp, keep)` – ChordPro in Zeilen mit Rolle zerlegen.
- `alignLines(A, B)` – Zeilen zweier Fassungen einander zuordnen (gleiche Reihenfolge, ähnlicher Text).
