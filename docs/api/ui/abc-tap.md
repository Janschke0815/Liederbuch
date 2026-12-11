# `src/ui/abc-tap.js`

[← Übersicht](../README.md)

Noten per Antippen ändern – im Akkord-Modus (PC: Knopf „Akkorde“ über der Vorschau, Handy: Bearbeiten → „Akkorde“), wie bei „Noten prüfen“ nach dem Bild-Import. Eine Note antippen öffnet eine Leiste: höher/tiefer, Länge, Punkt, Vorzeichen, Note ↔ Pause, Note oder Taktstrich danach, löschen. Jede Änderung wird im ABC-Text des Liedes umgeschrieben (Logik: core/abc-edit.js).

Welche Note: abcjs merkt sich je gezeichneter Note die Stelle im ABC-Text (startChar/endChar). Der Renderer schreibt an jeden Notenabschnitt, aus welchen Zeilen des Liedtexts seine Notenzeilen stammen (data-srcs). Am Handy ist die Akkord-Ansicht eine Kopie der Vorschau – die abcjs-Daten hängen an der Vorschau, darum wird über die Reihenfolge der Noten dorthin übersetzt.

**Benutzt:** [`core/abc-edit.js`](../core/abc-edit.md), [`core/abc.js`](../core/abc.md), [`core/chord-place.js`](../core/chord-place.md), [`core/chordpro.js`](../core/chordpro.md), [`core/chords.js`](../core/chords.md), [`i18n/index.js`](../i18n/index.md), [`render/song-view.js`](../render/song-view.md), [`ui/app-state.js`](app-state.md), [`ui/chord-tap.js`](chord-tap.md), [`ui/dom.js`](dom.md), [`ui/shortcuts.js`](shortcuts.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md)

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `tuneElems(tune)` – Alle Noten, Pausen und Taktstriche einer gezeichneten Melodie in Reihenfolge (abcjs-Elemente).
- `sourceOf(score, el)` – Stelle im Liedtext (Zeile, Spalten) einer abcjs-Note in der Vorschau-Notenzeile k.
- `mark(host, k, el)` – Gezeichnete Note (im Ort host) markieren.
- `close()`
- `onOutside(e)`
- `onKey(e)`
- `open(host, k, index)` – Note Nummer index in Notenabschnitt k wählen (Leiste öffnen bzw. neu füllen).
- `render()`
- `names()` – Akkordnamen wie in der Vorschau (transponiert) und zurück in den Text.
- `chordRow()` – Akkord über der Note: Akkorde des Liedes, anderer Akkord, entfernen.
- `act(id)` – Änderung anwenden und danach dieselbe (bzw. die neue) Note wieder wählen.
- `noteBefore()` – Text der letzten Note vor dem gewählten Taktstrich (in derselben Notenzeile des Liedtexts).
- `reopen(host, k, index)` – Nach dem Neuzeichnen der Vorschau dieselbe Note wieder wählen.
- `nearest(scoreEl, x, y)` – Note, Pause oder Taktstrich nahe der Tippstelle: waagerecht höchstens 14 px (Taktstriche 8 px) neben dem
- `onTap(host)` – Antippen einer Note in der Vorschau (PC) bzw. Akkord-Ansicht (Handy).
