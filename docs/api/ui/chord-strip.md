# `src/ui/chord-strip.js`

[← Übersicht](../README.md)

Akkord-Leiste über dem Texteditor: die Akkorde des Liedes und (heller) Vorschläge aus seiner Tonart. Ein Tipp fügt [G] an der Schreibmarke ein – steht die Marke schon in leeren Klammern [|], nur den Namen. So muss niemand Klammern und Akkordnamen tippen (Logik der Vorschläge: core/chord-suggest.js).

**Benutzt:** [`core/chord-suggest.js`](../core/chord-suggest.md), [`i18n/index.js`](../i18n/index.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/snippets.js`](snippets.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md)

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `insertChord(name)` – Akkord an der Schreibmarke einfügen.
- `render()` – Leiste zum aktuellen Liedtext neu füllen (nur wenn sich die Akkorde geändert haben).
