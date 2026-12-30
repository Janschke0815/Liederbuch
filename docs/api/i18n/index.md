# `src/i18n/index.js`

[← Übersicht](../README.md)

Mehrsprachigkeit (Fahrplan 36): alle Texte der Oberfläche stehen in Sprachdateien – de.js ist die Vorlage, en.js, es.js, fr.js, it.js die Übersetzungen. Im Code: t('schlüssel', { platzhalter }), in index.html:

```text
  data-i18n="schlüssel"              Text des Elements (nur Elemente ohne Kind-Elemente)
  data-i18n-html="schlüssel"         Text mit <b>, <code> … (nur eigene Texte aus den Sprachdateien)
  data-i18n-title / -aria / -placeholder / -href   title, aria-label, placeholder, href
```

Der Text in index.html ist nur Ersatz, falls ein Schlüssel fehlt – maßgeblich ist de.js.

Platzhalter: {name}. Mehrzahl: statt eines Textes { one: '1 Lied', other: '{count} Lieder' } – gewählt wird nach params.count und den Regeln der Sprache (Intl.PluralRules; im Französischen ist 0 „one“).

Welche Sprache: unter Einstellungen → App gewählt (prefs „lang“), sonst die erste passende Sprache des Browsers, sonst Englisch. Umschalten lädt die App neu (die meisten Texte entstehen beim Start). Nur Deutsch steckt fest im Programm (Vorlage und Ersatz für fehlende Schlüssel); jede andere Sprache wird beim Start nachgeladen (eigene Datei im Build, offline vorgehalten über lazy-files.json). So macht jede weitere Sprache die App nicht größer. Was die App in allen Sprachen kennen muss, steht in shared.js. Neue Sprache: Datei wie en.js anlegen, in LANGUAGE_NAMES, LOADERS und shared.js eintragen. Der Test tests/i18n.test.js meldet fehlende Übersetzungen und unbekannte Schlüssel.

**Benutzt:** [`i18n/de.js`](de.md), [`prefs.js`](../prefs.md)  
**Benutzt von:** [`account-ui.js`](../account-ui.md), [`app.js`](../app.md), [`books-ui.js`](../books-ui.md), [`books.js`](../books.md), [`core/abc-edit.js`](../core/abc-edit.md), [`core/abc-import.js`](../core/abc-import.md), [`core/abc.js`](../core/abc.md), [`core/musicxml.js`](../core/musicxml.md), [`formats/abo.js`](../formats/abo.md), [`formats/export-text.js`](../formats/export-text.md), [`formats/file-import.js`](../formats/file-import.md), [`formats/sync-file.js`](../formats/sync-file.md), [`formats/zip.js`](../formats/zip.md), [`i18n/page.js`](page.md), [`live-ui.js`](../live-ui.md), [`play-mode.js`](../play-mode.md), [`print-ui.js`](../print-ui.md), [`print/print-quick.js`](../print/print-quick.md), [`print/songbook.js`](../print/songbook.md), [`pwa.js`](../pwa.md), [`render/abc-view.js`](../render/abc-view.md), [`render/song-view.js`](../render/song-view.md), [`sample.js`](../sample.md), [`setlist-ui.js`](../setlist-ui.md), [`settings-ui.js`](../settings-ui.md), [`storage/all-books.js`](../storage/all-books.md), [`storage/repository.js`](../storage/repository.md), [`storage/setlists.js`](../storage/setlists.md), [`sync-ui.js`](../sync-ui.md), [`sync/abo-client.js`](../sync/abo-client.md), [`sync/account.js`](../sync/account.md), [`sync/dropbox.js`](../sync/dropbox.md), [`sync/evolu-db.js`](../sync/evolu-db.md), [`sync/google-auth.js`](../sync/google-auth.md), [`sync/google-drive.js`](../sync/google-drive.md), [`sync/sync-engine.js`](../sync/sync-engine.md), [`sync/webdav-client.js`](../sync/webdav-client.md), [`sync/webdav.js`](../sync/webdav.md), [`ui/abc-tap.js`](../ui/abc-tap.md), [`ui/abo.js`](../ui/abo.md), [`ui/add-songs.js`](../ui/add-songs.md), [`ui/all-books.js`](../ui/all-books.md), [`ui/capo-help.js`](../ui/capo-help.md), [`ui/chord-filter.js`](../ui/chord-filter.md), [`ui/chord-strip.js`](../ui/chord-strip.md), [`ui/chord-tap.js`](../ui/chord-tap.md), [`ui/context-menus.js`](../ui/context-menus.md), [`ui/files.js`](../ui/files.md), [`ui/harp-from-notes.js`](../ui/harp-from-notes.md), [`ui/harp-help.js`](../ui/harp-help.md), [`ui/install-help.js`](../ui/install-help.md), [`ui/language.js`](../ui/language.md), [`ui/list.js`](../ui/list.md), [`ui/modes-ui.js`](../ui/modes-ui.md), [`ui/notes-import.js`](../ui/notes-import.md), [`ui/omr-review.js`](../ui/omr-review.md), [`ui/paste.js`](../ui/paste.md), [`ui/preview-tools.js`](../ui/preview-tools.md), [`ui/publish.js`](../ui/publish.md), [`ui/restore-file.js`](../ui/restore-file.md), [`ui/scan-import.js`](../ui/scan-import.md), [`ui/selection.js`](../ui/selection.md), [`ui/share-with.js`](../ui/share-with.md), [`ui/share.js`](../ui/share.md), [`ui/shortcuts.js`](../ui/shortcuts.md), [`ui/snippets.js`](../ui/snippets.md), [`ui/song-actions.js`](../ui/song-actions.md), [`ui/song.js`](../ui/song.md), [`ui/toolbar.js`](../ui/toolbar.md), [`ui/trash.js`](../ui/trash.md), [`ui/versions.js`](../ui/versions.md), [`ui/view.js`](../ui/view.md)

## Exportiert

### `LANGUAGE_NAMES`

`= { de: 'Deutsch', en: 'English', es: 'Español', fr: 'Français', it: 'Italiano' }`

Namen der Sprachen in der eigenen Sprache (für die Auswahl) – zugleich die Liste aller Sprachen.

### `async loadLanguage(code)`

Wörterbuch einer Sprache laden.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `code` | `string` | Kürzel aus LANGUAGE_NAMES |

**Rückgabe:** `Promise<Record<string, string|object>>`

### `pickLanguage(choice, browser = [])`

Sprache wählen: die eingestellte, sonst die erste bekannte des Browsers, sonst Englisch.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `choice` | `string` | gespeicherte Wahl ('' = automatisch) |
| `[browser]` | `readonly string[]` | z. B. navigator.languages |

**Rückgabe:** `string` Kürzel aus LANGUAGE_NAMES

### `format(text, params = {})`

Platzhalter {name} ersetzen; unbekannte bleiben stehen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |
| `[params]` | `Record<string, any>` |  |

### `createT(dict, fallback = {}, locale = 'de')`

Übersetzungsfunktion für ein Wörterbuch; fehlt ein Schlüssel, gilt fallback, sonst der Schlüssel selbst.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `dict` | `Record<string, string\|{one: string, other: string}>` |  |
| `[fallback]` | `Record<string, string\|{one: string, other: string}>` |  |
| `[locale]` | `string` | Sprache für die Mehrzahl-Regeln |

**Rückgabe:** `(key: string, params?: Record<string, any>) => string`

### `PAGE_ATTRS`

`= [`

Attribute in index.html und was sie setzen.

### `translatePage(root = document, tr = t)`

Alle markierten Texte unter root übersetzen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[root]` | `ParentNode` |  |
| `[tr]` | `(key: string) => string` |  |

### `lang`

`= dict === de ? 'de' : wanted`

Sprache, in der die App gerade läuft (Kürzel aus LANGUAGE_NAMES).

### `t`

`= createT(dict, de, lang)`

Text zum Schlüssel in der aktuellen Sprache (fehlt er, der deutsche).

### `languageChoice()`

Gespeicherte Sprachwahl ('' = wie der Browser).

### `setLanguage(choice)`

Sprache wählen und die App neu laden.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `choice` | `string` | Kürzel oder '' für automatisch |

### `SHARED`

Weitergereicht aus `./shared.js` (für bestehende Aufrufer).
