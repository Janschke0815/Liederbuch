# `src/ui/omr-review.js`

[← Übersicht](../README.md)

„Noten prüfen“: nach dem Lesen eines Notenblatts das Bild mit den erkannten Notenzeilen und Noten zeigen. Man wählt, welche Notenzeilen die Melodie sind (Schlüssel antippen), und ändert einzelne Noten (Tonhöhe, Länge, Punkt, Vorzeichen, Pause, löschen, einfügen, Taktstrich). Das Ergebnis steht sofort als Noten darunter (ABC, wie im Lied) und wird mit „Übernehmen“ ins Lied gesetzt.

**Benutzt:** [`core/abc-import.js`](../core/abc-import.md), [`core/chordpro.js`](../core/chordpro.md), [`formats/omr.js`](../formats/omr.md), [`i18n/index.js`](../i18n/index.md), [`render/abc-view.js`](../render/abc-view.md), [`render/song-view.js`](../render/song-view.md), [`settings/settings.js`](../settings/settings.md), [`ui/dom.js`](dom.md), [`ui/shortcuts.js`](shortcuts.md)  
**Benutzt von:** [`ui/scan-import.js`](scan-import.md)

## Exportiert

### `reviewSheet(page, options = {})`

Erkannte Notenblatt-Seite prüfen lassen. Liefert die gewählten (und geänderten) Notenzeilen der Melodie
oder null, wenn ohne Noten weitergemacht wird.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `page` | `{canvas: HTMLCanvasElement, staves: object[]}` | aus scan-import.js readSheet |
| `[options]` | `{minor?: boolean, label?: string}` | Moll-Tonart; Text neben dem Titel (z. B. „Seite 1 von 2“) |

**Rückgabe:** `Promise<object[]|null>`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `renderVoices()` – Mehrstimmiger Satz: je Stimme ein Knopf (an/aus in allen Systemen) und ihr Schlüssel.
- `currentAbc()` – ABC aus den gewählten Notenzeilen.
- `draw()` – Zeichnen: Bild, Notenzeilen (blau = Melodie), Noten der Melodie, Auswahl.
- `lenLabel(len)`
- `update()`
- `async showResult()`
- `act(id)` – Änderung an der gewählten Note.
