# `src/ui/chord-tap.js`

[← Übersicht](../README.md)

Akkorde per Antippen. Am Handy: Bearbeiten → „Text | Akkorde“ – unter „Akkorde“ steht das Lied wie in der Vorschau, Antippen setzt Akkorde. Am PC: Knopf „Akkorde“ in der Leiste über der Vorschau. Ein Tipp öffnet eine Auswahl mit den Akkorden des Liedes, „anderer Akkord …“ und „entfernen“; der Akkord landet im ChordPro-Text (Logik ohne Bildschirm: core/chord-place.js). Außerdem: angetippte Akkorde und Harp-Tabs verschieben (◀ ▶, Pfeiltasten, Ziehen mit Maus oder Finger), Entf löscht, und „✎ Text“ (am PC auch Doppelklick) ändert den Text der Zeile – Akkorde und Tabs bleiben dabei an ihren Buchstaben (replaceLineText); dazu neue Zeile darunter und Zeile löschen.

Welche Textzeile: data-src an jeder .line (Renderer). Welche Spalte: sichtbare Liedtext-Zeichen der Zeile vor der getippten Stelle zählen (Akkord-Spans und unsichtbare Leerzeichen zählen nicht), dann am Wort- bzw. Silbenanfang einrasten (snapColumn). Ein Tipp auf einen Akkord wählt genau diesen.

**Benutzt:** [`core/chord-place.js`](../core/chord-place.md), [`core/chord-suggest.js`](../core/chord-suggest.md), [`core/chordpro.js`](../core/chordpro.md), [`core/chords.js`](../core/chords.md), [`core/harp.js`](../core/harp.md), [`i18n/index.js`](../i18n/index.md), [`modes.js`](../modes.md), [`prefs.js`](../prefs.md), [`render/song-view.js`](../render/song-view.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/abc-tap.js`](abc-tap.md)

## Exportiert

### `active(host)`

Ist Antippen (Akkorde, auch Noten: ui/abc-tap.js) an diesem Ort gerade an?

| Parameter | Typ | Bedeutung |
|---|---|---|
| `host` | `HTMLElement` | Vorschau (PC) oder Akkord-Ansicht (Handy) |

**Rückgabe:** `boolean`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `columnIn(lineEl, { node, offset = 0, before = null })` – Sichtbare Spalte in einer gerenderten Zeile – an Textstelle (node, offset) oder vor einem Akkord-Element.
- `caretAt(x, y)` – Textstelle unter dem Finger/Mauszeiger.
- `setEditMode(mode)` – Handy: Bearbeiten-Ansicht „Text“ oder „Akkorde“ (gemerkt).
- `syncChordView()` – Akkord-Ansicht am Handy: dieselbe Darstellung wie die Vorschau.
- `setPreviewOn(value)` – PC: Antippen in der Vorschau an/aus.
- `onTap(host)`
- `columnAtPoint(lineEl, x, y)` – Spalte an einer Bildschirmstelle in einer Zeile (für das Ziehen): genau dort, ohne Einrasten.
- `onDragStart(host)`
- `onDragMove(e)`
- `onDragEnd(e)`
- `placeCaret(lineEl, col)` – Senkrechten Strich an Spalte col in die gerenderte Zeile setzen.
- `removeCaret()`
- `lineText(src, text = editor.value)`
- `whereLabel(src, col, text, kind)` – Wo die Auswahl wirkt, als Text für die Kopfzeile: „vor „|sweet““ – in einer Zeile ohne Text (Intro)
- `closePick()`
- `onOutside(e)`
- `onKey(e)`
- `currentMark()` – Akkord bzw. Harp-Tab an der Stelle der Auswahl (je nach Umschalter) oder null.
- `applyKeep(newText, msg)` – Text ändern, Auswahl bleibt offen; „Rückgängig“ führt zum Stand vor der ersten Änderung dieser Auswahl.
- `nudge(d)` – ◀ ▶ bzw. Pfeiltasten: angetippten Akkord/Tab einen Buchstaben weiter – ohne einen nur die Einfügestelle.
- `removeCurrent()`
- `names()` – Ansicht wie in der Vorschau (transponiert) und zurück in den Text.
- `chordBuilder(done)` – Akkord aus Tasten: Grundton (C … B) antippen, dann die Art (Dur, m, 7 …) – die Art setzt den Akkord.
- `apply(newText, msg)`
- `openPick(target, x, y)`
- `modeSwitch()` – Umschalter oben in der Auswahl: Akkord, Mundharmonika-Tab (nur mit Schalter „Mundharmonika“) oder Text der Zeile.
- `topRow()` – Oberste Zeile der Auswahl: Umschalter Akkord | Harp | ✎ Text und Schließen.
- `arrows(col, len, has, what, intro = false)` – Pfeile in der Kopfzeile: verschieben den angetippten Akkord/Tab, sonst die Einfügestelle (im Intro auch über den Rand).
- `renderText()` – Text der Zeile ändern, neue Zeile darunter, Zeile löschen.
- `renderHarp()` – Auswahl für Mundharmonika-Tabs: Töne des Liedes, Kanal 1–10 blasen/ziehen, Bending, eigener Ton.
- `render()`
