# `src/ui/scan-import.js`

[← Übersicht](../README.md)

Lied aus Bild oder PDF: Text lesen, zu „Akkorde über dem Text“ setzen und im Einfügen-Dialog zeigen – dort prüft und korrigiert man, bevor das Lied angelegt wird.

```text
  - PDF mit Text (z. B. ausgedruckt aus Ultimate Guitar oder Word): Text direkt aus dem PDF (pdf.js)
  - Foto, Scan, Bildschirmfoto und PDF ohne Text (eingescannt): Texterkennung (Tesseract)
```

Alles läuft auf dem Gerät; Bild und Text gehen nicht ins Netz. Beide Bibliotheken werden erst beim ersten Gebrauch geladen (Tesseract aus ocr/, siehe vite.config.js).

**Benutzt:** [`formats/omr.js`](../formats/omr.md), [`formats/page-layout.js`](../formats/page-layout.md), [`i18n/index.js`](../i18n/index.md), [`ui/dom.js`](dom.md), [`ui/omr-review.js`](omr-review.md), [`ui/paste.js`](paste.md)  
**Benutzt von:** [`app.js`](../app.md), [`ui/files.js`](files.md)

## Exportiert

### `async importScans(files)`

Bilder und PDFs lesen und das Ergebnis im Einfügen-Dialog zeigen. Mehrere Dateien werden
mehrere Lieder (getrennt durch „---“).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `files` | `File[]` |  |

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `class Cancelled extends Error`
- `show(text, value = null)`
- `async loadPdfjs()`
- `async pdfPageWords(page)` – Wörter einer PDF-Seite mit Lage (y nach unten).
- `async pdfPageImage(page)` – PDF-Seite als Bild (für eingescannte PDFs ohne Text).
- `async readPdf(file, ocr)`
- `async pagesToText(pages, name = '')` – Erkannte Seiten -> Text. Bei Notenblättern zuerst „Noten prüfen“ zeigen; die gewählte Melodie kommt
- `async startOcr()` – Texterkennung starten; liefert eine Funktion Bild -> Zeilen und eine zum Beenden.
- `attachLyrics(sheet, lines)` – Liedtext unter jeder Notenzeile merken (für die Liedtextzeile in den Noten): Textzeilen zwischen der
- `async toCanvas(image)` – Bild (Datei oder Canvas) als Canvas.
- `canvasMask(canvas)` – Maske (dunkel/hell) eines Canvas, angepasst an ungleichmäßiges Licht.
- `scaled(canvas, k)` – Canvas um den Faktor k vergrößern.
- `async readSheet(canvas, read)` – Notenblatt: Notensysteme suchen (auch schräg oder gewölbt auf Fotos), mehrstimmige Systeme bündeln,
- `ocrLines(data, minConf = 15)` – Ergebnis der Texterkennung -> Zeilen mit Wörtern (Tesseract kennt die Zeilen schon).
