# `src/ui/context-menus.js`

[← Übersicht](../README.md)

Kontextmenüs (Rechtsklick / langes Drücken) für Lieder in der Liste und für die Vorschau, außerdem Doppelklick (spielen) und Entf (löschen) in der Liste.

**Benutzt:** [`books.js`](../books.md), [`context-menu.js`](../context-menu.md), [`i18n/index.js`](../i18n/index.md), [`modes.js`](../modes.md), [`settings/settings.js`](../settings/settings.md), [`ui/all-books.js`](all-books.md), [`ui/app-state.js`](app-state.md), [`ui/capo-help.js`](capo-help.md), [`ui/chord-filter.js`](chord-filter.md), [`ui/dom.js`](dom.md), [`ui/harp-help.js`](harp-help.md), [`ui/list-select.js`](list-select.md), [`ui/list.js`](list.md), [`ui/preview-tools.js`](preview-tools.md), [`ui/share.js`](share.md), [`ui/song-actions.js`](song-actions.md), [`ui/song.js`](song.md), [`ui/versions.js`](versions.md), [`ui/view.js`](view.md)  
**Benutzt von:** [`app.js`](../app.md)

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `otherBookItem(song)` – „In anderes Liederbuch“: Untermenü mit allen Büchern, in die man schreiben darf (kopieren).
- `diagramMenu(fig)` – Menü an einem Griffbild: „Kann ich“ blendet es aus (eigene Griffe, „Was kann ich spielen?“).
