# `src/ui/files.js`

[← Übersicht](../README.md)

Dateien öffnen (Sicherung als ZIP oder JSON, ChordPro- und Textdateien) und Sichern als ZIP. Dateien kommen aus dem Dateidialog, per Ziehen & Ablegen oder per „Öffnen mit Liederbuch“.

**Benutzt:** [`books.js`](../books.md), [`formats/backup.js`](../formats/backup.md), [`formats/chordpro-files.js`](../formats/chordpro-files.md), [`formats/file-import.js`](../formats/file-import.md), [`formats/sync-file.js`](../formats/sync-file.md), [`formats/zip.js`](../formats/zip.md), [`i18n/index.js`](../i18n/index.md), [`prefs.js`](../prefs.md), [`storage/repository.js`](../storage/repository.md), [`storage/setlists.js`](../storage/setlists.md), [`ui/add-songs.js`](add-songs.md), [`ui/app-state.js`](app-state.md), [`ui/dom.js`](dom.md), [`ui/paste.js`](paste.md), [`ui/restore-file.js`](restore-file.md), [`ui/scan-import.js`](scan-import.md), [`ui/song.js`](song.md)  
**Benutzt von:** [`app.js`](../app.md)

## Exportiert

### `async importFiles(files)`

Importiert Dateien (Sicherung, ZIP, ChordPro, Text; Bilder und PDFs über den Einfügen-Dialog).

### `chooseFiles()`

Dateiauswahl zum Öffnen von Liedern oder Sicherungen.

### `async saveBackup()`

Sichern: eine ZIP-Datei mit lesbaren ChordPro-Dateien, Setlisten und vollständiger JSON.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `async importBackup(name, data)` – Sicherung (JSON) übernehmen: Lieder, Papierkorb, Setlisten.
- `async bookData()` – Aktueller Stand des Liederbuchs wie in der Sicherung (Lieder + Setlisten).
- `async importZip(name, entries)` – ZIP öffnen: erst die JSON-Sicherung (falls vorhanden), dann die .cho-/.txt-Dateien abgleichen –
- `showImportReport(summary, report)` – Nach dem Öffnen einer ZIP: was aus den Dateien übernommen wurde.
