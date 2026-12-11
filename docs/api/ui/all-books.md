# `src/ui/all-books.js`

[← Übersicht](../README.md)

Gesamtansicht „Alle Liederbücher“ (ab 2.14): Leiste über der Liste mit Anzahl und „In … öffnen“, und der Sprung vom Lied in sein eigenes Liederbuch (dort lässt es sich bearbeiten). Die Lieder liefert storage/all-books.js; die Ansicht ist nur zum Lesen (readOnly in app-state.js), Setlisten gibt es hier nicht.

**Benutzt:** [`books.js`](../books.md), [`i18n/index.js`](../i18n/index.md), [`prefs.js`](../prefs.md), [`storage/all-books.js`](../storage/all-books.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/context-menus.js`](context-menus.md)

## Exportiert

### `openInOwnBook(song)`

Lied in seinem eigenen Liederbuch öffnen: Buch wechseln (die Seite lädt neu) und das Lied dort öffnen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `{id: string, bookId?: string}` | Lied der Gesamtansicht |

### `openInBookItem(song)`

Menüeintrag „In ‚Band' öffnen“ für ein Lied der Gesamtansicht (sonst null).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `song` | `{id: string, bookName?: string}` |  |

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `async renderBar()` – Leiste über der Liste: wie viele Bücher und Lieder, Knopf zum Buch des geöffneten Liedes.
