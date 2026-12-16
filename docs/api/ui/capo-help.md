# `src/ui/capo-help.js`

[← Übersicht](../README.md)

Capo-Hilfe: schlägt Capo-Lagen vor, in denen das Lied mit möglichst einfachen Griffen klingt wie bisher. Wählt man eine, ändern sich {capo} im Text und die Transposition – der Klang bleibt. Oben steht, wie man jetzt spielt, darunter nur die Lagen, die einfacher sind; der Rest ist eingeklappt. „Capo nur eintragen“ setzt {capo} ohne die Griffe zu ändern (Lied ist schon für Capo geschrieben).

**Benutzt:** [`core/capo.js`](../core/capo.md), [`core/chord-shapes.js`](../core/chord-shapes.md), [`core/chordpro.js`](../core/chordpro.md), [`core/chords.js`](../core/chords.md), [`core/harp-transpose.js`](../core/harp-transpose.md), [`core/meta-edit.js`](../core/meta-edit.md), [`i18n/index.js`](../i18n/index.md), [`render/song-view.js`](../render/song-view.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/context-menus.js`](context-menus.md)

## Exportiert

### `openCapoHelp()`

Capo-Hilfe für das geöffnete Lied.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `chordChips(chords)` – Griffe als Kästchen, Barré-Griffe hervorgehoben.
- `scoreText(o)` – „alle ohne Barré“ bzw. „2 Griffe mit Barré“.
- `optionButton(o, capoOld, recommended)`
- `nowBox(song, now, capoOld)` – Kasten „So spielst du jetzt“: Capo, klingende Tonart, Griffe.
