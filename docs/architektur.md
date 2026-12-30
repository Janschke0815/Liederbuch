# Architektur

Wie das Liederbuch aufgebaut ist und wie die Teile zusammenspielen. Die Beschreibung jeder einzelnen
Funktion steht in der [API-Dokumentation](api/README.md), die aus den Kommentaren im Quelltext erzeugt wird.

## Grundsätze

- **Einfacher Aufbau.** Reines JavaScript (ES-Module) ohne Framework. [Vite](https://vite.dev) ist
  Entwicklungsserver (`npm run dev`) und baut die App für die Veröffentlichung (`npm run build` → `dist/`).
  Bibliotheken nur, wo sie echte Arbeit sparen.
- **Offline zuerst.** Alle Lieder liegen im Browser (IndexedDB). Die Cloud ist ein Abgleich, kein Muss.
- **Lesbare Dateien.** Lieder sind ChordPro-Text – in der App, auf dem WebDAV-Server und in der Sicherung.
- **Logik ohne Bildschirm.** Alles, was rechnet (Parser, Transponieren, Dateiformate, Abgleich), kommt ohne
  DOM aus und ist mit Tests abgesichert (`tests/`).

## Schichten

Abhängigkeiten zeigen nur nach unten. Ein Modul darf alles darunter benutzen, nie etwas darüber.
Ausnahme wie `prefs.js`: `src/i18n/` (Texte, `t()`) darf jede Schicht benutzen – auch `core` für Fehlermeldungen
und Notennamen; es hängt selbst nur von `prefs.js` ab.

```mermaid
flowchart TD
  ui["Oberfläche<br>src/app.js · src/ui/ · *-ui.js · play-mode.js"]
  render["Darstellung<br>src/render/ · src/print/ · src/settings/"]
  sync["Abgleich<br>src/sync/"]
  storage["Speicher<br>src/storage/"]
  formats["Dateiformate<br>src/formats/"]
  core["Logik<br>src/core/"]
  ui --> render & sync & storage & formats & core
  render --> core
  sync --> storage & formats & core
  storage --> core
  formats --> core
```

| Schicht | Ordner | Aufgabe |
|---|---|---|
| Logik | `src/core/` | ChordPro lesen, Akkorde transponieren, Capo, Harp-Tabs, Wiederholungen, Liedinfo im Text ändern, Sortieren, Spielmodus-Rechnungen, Textfunktionen |
| Dateiformate | `src/formats/` | `.cho`-Dateien und Dateinamen, ZIP, Sicherung, Import von Text und Ultimate Guitar, Export als Text |
| Speicher | `src/storage/` | Lieder und Setlisten in IndexedDB; weiches Löschen (Papierkorb), Export/Import |
| Abgleich | `src/sync/` | Sync-Engine (zusammenführen), Anbieter Google Drive, eigenes Konto, Dropbox und WebDAV, Anmeldungen |
| Live-Modus | `src/live/`, `src/live-ui.js` | kleiner MQTT-Client (WebSocket), Raum-Code und AES-GCM-Verschlüsselung, Live-Raum über zwei öffentliche Server; Dialog und Mitsinger-Ansicht im Spielmodus |
| Darstellung | `src/render/`, `src/print/`, `src/settings/` | Lied -> HTML, Griffbilder, Seitenumbruch für den Druck, Darstellungs-Einstellungen |
| Oberfläche | `src/app.js`, `src/ui/`, `src/*-ui.js`, `src/play-mode.js` | alles, was man sieht und anklickt |

## Datenmodell

**Lied** (IndexedDB, Speicher `songs`) – Beschreibung aller Felder in [`types.js`](api/types.md):

```js
{ id, chordpro,                 // der Liedtext – die einzige „Wahrheit“
  title, artist, sortTitle, tags, // daraus abgeleitet (für Liste und Suche)
  transpose, accidentals, note,  // Ansicht und private Notiz
  createdAt, updatedAt, deletedAt }
```

**Setliste** (Speicher `setlists`): `{ id, name, items: [{ songId, transpose, note }], createdAt, updatedAt, deletedAt }`.

**Zwischenspeicher:** `SongRepository` liest die Lieder einmal aus IndexedDB und hält sie im Speicher
(samt vorbereitetem Suchtext je Lied); jeder Schreibvorgang über den Store verwirft ihn, ebenso `invalidate()`
(beim Zurückkehren in die App, falls ein anderer Tab etwas geändert hat). `change` sagt bei `update` mit
`detail.listChanged`, ob sich etwas geändert hat, das die Liederliste zeigt – sonst zeichnet sie sich nicht neu.
Ein anderes Lied öffnen setzt in der Liste nur die Markierung um.

Gelöscht wird **weich**: `deletedAt` wird gesetzt, der Datensatz bleibt als „Grabstein“, damit der Abgleich die
Löschung an andere Geräte weitergeben kann. Im Papierkorb lässt er sich wiederherstellen.

**Song-Modell** (Ergebnis von `parseChordPro`, Aufbau im Kopf von [`core/chordpro.js`](api/core/chordpro.md)):
`meta` (Titel, Interpret, Tonart …) und `blocks` (Abschnitte mit Zeilen aus Akkord-/Text-Segmenten).

## Ein Lied bearbeiten – was passiert

```mermaid
sequenceDiagram
  participant E as Editor (ui/song.js)
  participant R as SongRepository
  participant L as Liste (ui/list.js)
  participant S as SyncEngine
  E->>E: Tippen: Vorschau sofort neu (renderPreview)
  E->>R: 0,5 s nach der letzten Taste: update(id, {chordpro})
  R-->>L: Ereignis „change“ -> Liste neu zeichnen (nur wenn Titel, Tags o. Ä. betroffen)
  R-->>S: Ereignis „change“ -> Abgleich in Kürze
  S->>S: lesen, zusammenführen (neuestes updatedAt gewinnt), schreiben
  S-->>R: applyRemote(Änderungen anderer Geräte)
  R-->>E: Ereignis „remote-change“ -> geöffnetes Lied auffrischen
```

## Abgleich

Die **Sync-Engine** (`sync/sync-engine.js`) kennt nur zwei Dinge vom Anbieter: `read()` und `write()`.
Sie liest den Stand in der Cloud, führt ihn mit dem eigenen zusammen (pro Datensatz gewinnt das neuere
`updatedAt`, Löschungen sind Grabsteine) und schreibt das Ergebnis zurück. Hat sich die Cloud inzwischen
geändert (`ConflictError`), liest sie neu und versucht es noch einmal.

| Anbieter | Ablage | Besonderheit |
|---|---|---|
| Google Drive (`google-drive.js`, Anmeldung `google-auth.js`) | eine JSON-Datei pro Liederbuch | Teilen über Drive-Freigaben (lesen/bearbeiten); Google setzt die Rechte durch, mit Leserechten gleicht die Engine nur ab (`readOnly`) |
| WebDAV (`webdav.js`, `webdav-client.js`) | `Lieder/*.cho`, `Setlisten/*.txt`, `Liederbuch.json` nur als Hinweis | Dateien auch direkt auf dem Server bearbeitbar; jedes Gerät merkt sich, welche Dateien es gesehen hat, und erkennt so Umbenennen und Löschen |
| Direkt-Abgleich (im Code „Konto“: `account-provider.js`, Anmeldung `account.js`, Evolu `evolu-db.js`) | eine Zeile je Datensatz in einer verschlüsselten Evolu-Datenbank, alle Bücher eines Kontos zusammen | Abgleich über das Relay des Kontoservers (`server/`) oder das kostenlose von Evolu; meldet Änderungen sofort |

**Direkt-Abgleich:** Alles hängt an 12 Wörtern, aus denen Evolu die Schlüssel ableitet. Ohne Kontoserver (Standard) gibt man
sie auf jedem Gerät ein. Erst mit `ACCOUNT_SERVER` zeigt die App auch Name und Passwort: Aus dem Passwort entstehen im
Browser (PBKDF2, HKDF) ein Nachweis für den Server und ein Schlüssel, mit dem die 12 Wörter verschlüsselt beim Server
liegen – er kann weder sie noch die Lieder lesen. `server/accounts.js` verwaltet die Konten, `server/app.js` HTTP und die
Weiterleitung an das Relay, `server/index.js` startet beides. Die Lieder bleiben in der IndexedDB der App; Evolu ist nur
der Transportweg und wird erst bei Benutzung geladen.

## Mehrere Liederbücher

`books.js` führt die Liederbücher eines Geräts: das persönliche (`PERSONAL`), eigene (`own`, ab 2.2),
geteilte (`shared`, Drive-Datei eines anderen) und Abos. Jedes hat eine eigene IndexedDB (`dbName`);
`ui/app-state.js` öffnet nur die des aktiven Buchs, ein Wechsel lädt die Seite neu.

**Gesamtansicht „Alle Liederbücher“ (ab 2.14):** `ALL` aus `books.js` ist kein Eintrag der Liste, sondern
ein eigener Wert für `activeBook` (ab zwei Büchern). `app-state.js` öffnet dann `storage/all-books.js`: einen
Speicher mit der üblichen Schnittstelle über alle Datenbanken. Er liefert die Lieder mit `bookId`, `bookName`,
`bookIndex` und der ID „<Buch>~<Lied>“; Schreiben (Transposition, Notiz) geht in die Datenbank des Buchs,
Anlegen und Löschen nicht. So funktionieren `SongRepository`, Liste, Suche, Vorschau, Spielmodus und Druck
unverändert; die Ansicht läuft als `readOnly` (`allBooks` in app-state.js, `body[data-readonly=all]`),
ohne Setlisten (Speicher im RAM) und ohne Abgleich. `ui/all-books.js` zeigt die Leiste und öffnet ein Lied
im eigenen Buch (Buch merken, `lastSong` setzen, neu laden). Das persönliche
lässt sich umbenennen (`personalName`, `personalBookName()`). Oberfläche (ab 2.6 ein Dialog `#books-dialog`):
oben Liste, Einladungen und „Hinzufügen …“ aus `books-ui.js`, darunter Abgleich und Teilen des geöffneten
Buchs aus `sync-ui.js`; `setupSync` richtet beides ein und reicht dem Liederbuch-Teil nur, was er von der
Cloud braucht (`cloud.prepare` füllt den Cloud-Teil bei jedem Öffnen). Rückfragen: `askConfirm`/`askText`
(ui/dom.js, Dialog `#ask-dialog`) statt `confirm()`/`prompt()`. Speicherort,
Zugangsdaten und Anmeldung liegen je Buch unter `bookKey(book, 'webdav.url')` usw. (gelesen über
`sync/book-settings.js`) – für das
persönliche und vor 2.2 geteilte Bücher sind das die alten, globalen Schlüssel (keine Umstellung),
sonst `…:<Buch-ID>`. `GoogleAuth` (`tokenKey`, `accountKey`, `login_hint`), `DropboxProvider`
(`tokenKey`, `path`) und `GoogleDriveProvider` (`fileName`, `fileIdKey`) bekommen diese Schlüssel von
`sync-ui.js`; so hat jedes Buch sein eigenes Konto.

## Abos (private Gruppen)

Ein abonniertes Liederbuch ist ein eigenes Liederbuch (`books.js`: `abo: { url, … }`, eigene Datenbank)
mit `readOnly` (`ui/app-state.js`). Es wird nie mit der Cloud abgeglichen, sondern über die Abo-Datei:
`sync/abo-client.js` lädt sie (Anmeldung, ETag), `SongRepository.replaceFromAbo` übernimmt den Stand
(die eigene Notiz bleibt; Transposition und Schreibweise kommen vom Herausgeber, sobald er sie ändert). Veröffentlichen (`ui/publish.js`) schreibt die Datei
(`formats/abo.js`, lesbares JSON) in den WebDAV-Ordner oder zum Herunterladen.

## Oberfläche

`src/app.js` steckt nur zusammen. Gemeinsamer Zustand liegt in [`ui/app-state.js`](api/ui/app-state.md):
Liederbuch, Datenbanken (`repo`, `sets`), das geöffnete Lied (`state.current`) und die größeren Bereiche
(`services.printer`, `services.play`, `services.setlists`).

Module verständigen sich über **Ereignisse** statt sich gegenseitig zu importieren:

| Ereignis | Wo | Bedeutung |
|---|---|---|
| `songopened` | `window` | ein anderes Lied ist geöffnet (Liste markiert es, Setlisten passen sich an) |
| `change` | `repo`, `sets` | Lieder/Setlisten geändert (Liste neu zeichnen, Abgleich anstoßen) |
| `remote-change` | `repo`, `sets` | Änderungen von anderen Geräten angekommen |
| `settingschange` | `window` | Darstellungs-Einstellungen gespeichert |
| `metronome-beat` | `window` | Schlag des Metronoms (Anzeige blinkt) |

Gespeicherte Werte pro Gerät (localStorage) laufen über [`prefs.js`](api/prefs.md), Tastenkürzel über
[`ui/shortcuts.js`](api/ui/shortcuts.md) – beides jeweils an einer Stelle mit Standardwerten bzw. Tabelle.

## Texte und Sprachen

Texte der Oberfläche stehen in `src/i18n/de.js` (Vorlage) und den Übersetzungen `en.js`, `es.js`, `fr.js`,
`it.js`, flach nach Bereich benannt
(`menu.print`, `list.count.songs` …). Im Code: `t('schlüssel', { platzhalter })` aus
[`i18n/index.js`](api/i18n/index.md); Mehrzahl als `{ one, other }`, gewählt nach `count` und `Intl.PluralRules`.
Nur `de.js` steckt fest im Programm; die gewählte andere Sprache lädt `index.js` beim Start nach (eigene Datei
im Build, offline vorgehalten über `lazy-files.json`). Was alle Sprachen zugleich braucht (Beispiellied erkennen,
Standardname des ersten Liederbuchs), steht in `i18n/shared.js`. Neue Sprache: Datei wie `en.js` anlegen und in
`LANGUAGE_NAMES`, `LOADERS` (index.js) und `shared.js` eintragen – der Test prüft den Rest. In `index.html`
markieren `data-i18n` (Text), `data-i18n-html`, `data-i18n-title`, `data-i18n-aria` und
`data-i18n-placeholder` die Stellen; `i18n/page.js` übersetzt sie als erstes Modul, bevor andere Module
Texte lesen. Der deutsche Text in `index.html` ist nur Ersatz. Die Sprache folgt dem Browser bzw.
Einstellungen → App (prefs `lang`); Umschalten lädt neu. `tests/i18n.test.js` meldet fehlende Übersetzungen,
abweichende Platzhalter, HTML-Tags und Schlüssel, die es nicht gibt.

Liedinhalte: Was die App neu ins Lied schreibt (Bausteine „Strophe“/„Refrain“, Beispiellied, Vorlage „Neues
Lied“, Noten-Gerüst), entsteht in der eingestellten Sprache; gespeicherte Lieder bleiben, wie sie sind.
`isSampleSong` (sample.js) erkennt das Beispiellied in jeder Sprache. Bewusst deutsch bleiben Dateiformate,
die die App wieder einliest oder mit anderen Geräten teilt: Dateinamen „Ohne Titel“, Setlisten-Dateien und
die Liesmich-Dateien auf WebDAV und in der ZIP-Sicherung. `sync-ui.js` erkennt WebDAV-Fehler an deutschen
und englischen Stichwörtern.

## Gestaltung (CSS)

- `src/render/song-view.css` – das Lied selbst; alle Werte als CSS-Variablen (Schrift, Farben, Abstände),
  die `settings/settings.js` setzt.
- `src/styles/*.css` – die Oberfläche, eine Datei pro Bereich. Die Reihenfolge der `<link>` in `index.html`
  zählt: Grundlagen zuerst, Bereiche danach.
- `src/print/print.css` – nur für den Druck.

Vor und nach CSS-Umbauten mit [`tools/css-snapshot.js`](../tools/css-snapshot.js) vergleichen.

## Offline und Installation

`src/pwa.js` meldet den Service Worker (`public/sw.js`) an – nur in der gebauten App; beim Entwickeln
wird er abgemeldet, damit keine alten Dateien aus dem Cache kommen. Strategie „Netz zuerst, sonst Cache“: Mit Verbindung
kommt immer die neueste Version, ohne Verbindung die zuletzt geladene. Es gibt keine Dateiliste zu pflegen.

## Tests und Dokumentation

| Was | Wie |
|---|---|
| Tests | `npm run dev`, dann http://localhost:5173/tests/ öffnen |
| API-Dokumentation | `python tools/make-docs.py` erzeugt `docs/api/` aus den Kommentaren |
| Fehlende Kommentare finden | `python tools/make-docs.py --check` |

## Kommentare schreiben

Über jede exportierte Funktion, Klasse und öffentliche Methode gehört ein JSDoc-Kommentar (ähnlich Doxygen):

```js
/**
 * Einen Ton um Halbtöne verschieben.
 * @param {string} note      z. B. 'F#' oder 'Bb'
 * @param {number} steps     Halbtöne (auch negativ)
 * @param {boolean} useFlats mit b statt # schreiben
 * @returns {string}
 */
export function transposeNote(note, steps, useFlats) { … }
```

Oben in jeder Datei erklären ein paar `//`-Zeilen, wofür das Modul da ist – daraus entsteht die Übersicht.

## Lied aus Bild oder PDF

`ui/scan-import.js` holt Wörter mit ihrer Lage auf der Seite: aus einem PDF mit pdf.js (`getTextContent`;
ein Textstück wird nach den gemessenen Buchstabenbreiten der Schrift in Wörter geteilt), aus Bildern und
PDFs ohne Text mit Tesseract (Zeilen, Wörter und Buchstaben mit Kasten). Beide Bibliotheken werden per
`import()` erst bei Bedarf geladen; Worker, WebAssembly-Kern und Sprachdaten von Tesseract stellt
`vite.config.js` unter `ocr/` bereit (beim Entwickeln aus `node_modules`, beim Bauen nach `dist/ocr/`).

`formats/page-layout.js` ist reine Logik: Zeilen bilden (`groupLines`), Seitenzahlen weglassen, große
Abstände werden Leerzeilen. Akkord- und Harp-Zeilen werden nicht nach Leerzeichen, sondern nach x-Lage auf
den Buchstaben der Textzeile darunter gesetzt (`columnAt`) – so stimmt die Lage auch bei
Proportionalschrift. Zweispaltige Seiten erkennt `findGutter` an einer senkrechten Lücke im mittleren
Teil, die kaum eine Zeile kreuzt, mit Textzeilen links und rechts auf gleicher Höhe; `splitColumns` gibt
dann Kopf, linke Spalte, rechte Spalte und Fuß in Lesereihenfolge. `repairChordLine` richtet typische
Lesefehler in Zeilen, die schon überwiegend aus Akkorden bestehen. Das Ergebnis ist „Akkorde über dem Text“ und geht in den Einfügen-Dialog
(`openImport`), also durch denselben Import wie kopierter Text.

Erprobt an einem echten Liederbuch (173 PDFs: 76 mit Text, 97 eingescannt, viele davon Notenblätter).
Daraus kommen weitere Korrekturen:
- `fixSpaceGlyphs`: Schriften ohne Unicode-Zuordnung liefern Leerzeichen als „!“ oder „%“. Das wird je Schrift erkannt, wenn kaum echte Leerzeichen da sind und ein Satzzeichen auffällig oft nach Wörtern steht.
- `splitTitleLine`: „Titel – Interpret“ wird in zwei Zeilen geteilt. Der Einfügen-Dialog liest eine Strichzeile sonst als „Interpret – Titel“, wie bei Text aus dem Netz.
- `repairChordLine` richtet zusätzlich „Cc“ zu C und „Arn“ zu Am und teilt zusammengelesene Akkorde („FCF“) mithilfe der Buchstabenkanten. Nach dem Teilen in Spalten läuft es noch einmal.
- `repairTextLine` macht aus „|“ wieder „I“.
- `isNoiseLine` lässt Zeichenmüll aus Notenlinien weg.

Notenblätter: Einzeln stehende Akkordbuchstaben über Notenlinien übersieht Tesseract auf der ganzen
Seite fast immer.
- `scan-import.js` misst deshalb je Bildzeile den Anteil dunkler Punkte. `findStaves` sucht darin fünf Linien mit gleichem Abstand.
- Den Streifen darüber (`chordBand`) liest es einzeln mit PSM 6, einmal in einfacher und einmal in doppelter Größe.
- `bandChords` behält davon nur Akkorde mit Großbuchstaben, ohne den Notenschlüssel am Zeilenanfang und ohne Doppelte.
- `layoutSheet` verwirft Zeilen aus Streifen und Notensystem, verbindet Silben (`joinSyllables`, Buchstabenlage bleibt) und setzt die Akkordzeile über jede Textzeile darunter.
- Mehrere Textzeilen unter aufeinanderfolgenden Systemen sind Strophen. Sie werden nacheinander ausgegeben.
- Eine Zeile mit „3.“ oder „Refrain:“ beginnt einen neuen Block.

Melodie (`formats/omr.js`, einfache Notenerkennung auf einer Schwarz-Weiß-Maske, ohne DOM):
- `lineDarkness` (Anteil langer waagerechter Striche je Bildzeile) ergänzt `findStaves`: so gilt eng gesetzter Text nicht als Notensystem.
- `readStaff` bestimmt je System die genaue Lage der Linien je Streifen (schiefe Scans) und rechnet die Linien heraus, aber nur in ihrer gemessenen Dicke, damit anliegende Notenköpfe ganz bleiben.
- Dann sucht es senkrechte Striche (Hälse, Taktstriche; Lücken im Scan werden überbrückt) und Notenköpfe: gefüllt nach Dichte in Kopfgröße, ohne Balken; hohl als Ring mit leerer Mitte; die Höhe aus dem Schwerpunkt.
- Ein Kopf gehört zu einem Hals; Fähnchen und Balken zählt es am Halsende. Punkte, Vorzeichen vor dem Kopf, Pausen und Wiederholungspunkte sind kleine Einzelteile.
- Am Zeilenanfang kommt nach dem Schlüssel die Tonart (Kreuz: zwei senkrechte Striche, B: einer mit Bauch).
- `toAbc` setzt daraus ABC (L:1/8): Tonart nach Mehrheit der Systeme, Taktart nach der häufigsten Taktsumme, Akkorde aus den Akkordstreifen über der nächsten Note.
- Fotos: `binarize` vergleicht jeden Punkt mit der Helligkeit seiner Umgebung (Summenbild). `findStaffPaths` sucht Systeme in senkrechten Streifen und verbindet sie zu einem Verlauf (`path`, abgefragt mit `topAt`), damit schräge und gewölbte Seiten gehen.
- `groupStaves` bündelt Systeme, die ein schmaler Strich über die Lücke verbindet (Taktstrich, Klammer: mehrstimmiger Satz); die oberste ist zunächst die Melodie.
- `readStaff` sucht nur bis zur Mitte zum Nachbarsystem (`minY`/`maxY`). Hohle Köpfe erkennt es zusätzlich an einem eingeschlossenen Loch, Fähnchen nur, wenn sie dicker sind als Linienreste.
- Schlüssel: `readStaff` liefert `clef` (Umriss am Zeilenanfang: Violinschlüssel ragt über und unter das System, Bassschlüssel endet über der untersten Linie, sonst Alt). `scan-import.js` gibt jeder Notenzeile ihre Stimme im System (`voice`) und gleicht den Schlüssel je Stimme über alle Systeme ab (Mehrheit).
- `alignVoices` (mehrstimmig): Taktstriche aller gewählten Stimmen eines Systems zusammentragen und für alle verwenden; je Takt die längste Stimme als Ziel (`pads`), kürzere bekommen eine unsichtbare Pause `x`. `scan-import.js` schneidet in allen Stimmen den Zeilenanfang der obersten ab (Taktart-Ziffern).
- `toAbc` mit mehreren Stimmen: Kopf mit `%%score` und `V:n clef=…`, dann je System jede gewählte Stimme als `[V:n] …`; `clefShift` rechnet die Stufen auf den Violinschlüssel um.
- Liedtext: `scan-import.js` (`attachLyrics`) merkt sich je Notenzeile die Textzeilen darunter (bis zum Akkordstreifen der nächsten). `abcLyrics` ordnet jede Silbe der nächsten Note zu (näher an ihr als an der folgenden), verbindet getrennte Silben mit „-“, setzt „*“ für Noten ohne Silbe; `toAbc` schreibt je Strophe eine `w:`-Zeile.
- `ui/omr-review.js` („Noten prüfen“) zeigt das Bild mit Systemen und Zeichen; Änderungen gehen direkt in die Zeichenliste der Systeme, das ABC entsteht daraus neu (`toAbc`). Tasten: `SHORTCUTS.omr`.
- `scan-import.js` hängt das Ergebnis als `{start_of_abc}`-Abschnitt an; `pastedToSongs` reicht solche Abschnitte unverändert durch und wandelt nur den Rest um.

Gemessen wird so: Text-PDFs als Bild rendern, erkennen und mit dem PDF-Text vergleichen. Nach allen Korrekturen stehen 75–77 % der Akkorde an genau der richtigen Stelle, weitere 7 % ein Zeichen daneben.

## Noten (ABC-Notation)

Noten antippen (Akkord-Modus): Der Parser gibt jeder Notenzeile ihre Zeilennummer im Liedtext (`src`), `renderAbcBlock` schreibt sie als `data-srcs` an den Notenabschnitt (`abcBodyLines`: welche Zeilen nach `completeAbc` Notenzeilen sind). Harp-Tabs setzt `ui/chord-tap.js` im Modus „Harp“ mit `harpAt`/`setHarpAt`/`removeHarpAt`/`songHarps` (core/chord-place.js, hinter einen Akkord an derselben Stelle). Akkorde über Noten: `noteChord`/`setNoteChord` (core/abc-edit.js). `ui/abc-tap.js` findet zur angetippten Note das abcjs-Element (`startChar`/`endChar` im gezeichneten ABC), rechnet über Zeile und Spalte auf den Liedtext zurück und ändert den Ausschnitt mit `core/abc-edit.js`. Taktstriche (abcjs `el_type: bar`) gehen genauso; sie lassen sich löschen oder durch eine andere Art (`|`, `||`, `|]`, `|:`, `:|`, `::`) ersetzen, auch durch Klammern für den 1./2. Durchgang (`|1`, `:|2`). Am Handy ist die Akkord-Ansicht eine Kopie der Vorschau; die Note wird über ihre Reihenfolge in die Vorschau übersetzt, wo die abcjs-Daten hängen.

Noten stehen als Abschnitt `{start_of_abc}` … `{end_of_abc}` im ChordPro-Text. Der Parser behandelt ihn
wie einen Tab-Abschnitt: Blocktyp `abc`, Zeilen `{type: 'abc', text}` unverändert. `core/abc.js` ist reine
Textlogik ohne Bildschirm: fehlende Kopfzeilen ergänzen (`completeAbc`: `X:1`, Takt und Tonart aus der
Liedinfo), Akkorde finden (`abcChords`), Tempo (`abcTempo`), Gerüst für den Baustein (`abcSkeleton`).

`renderSong` legt nur einen Platzhalter an (`.abc-score` mit `data-abc`, `data-transpose`, `data-chords`,
`data-tempo`). `render/abc-view.js` füllt ihn mit `renderScores(root)`: lädt abcjs per `import()` (eigener
Baustein, nur bei Bedarf), zeichnet je Notenzeile ein SVG (`oneSvgPerLine`, Klasse `atomic`, damit
`print/paginate.js` zwischen Notenzeilen umbricht) und benennt die Akkorde über den Noten wie im Liedtext
(`chordNamer`, also mit derselben Transposition und ♯/♭-Wahl). abcjs misst beim Zeichnen; das geht nur
im Dokument, deshalb wird unsichtbar außerhalb des Bildschirms gezeichnet und dann umgehängt. Ein
`ResizeObserver` bricht bei geänderter Breite neu um; unveränderte Abschnitte übernehmen beim Tippen
ihr fertiges Bild. Aufrufer: Vorschau (`ui/song.js`), Spielmodus (wartet vor dem Messen der Spalten),
Druck (zeichnet in der Spaltenbreite, bevor der Seitenumbruch misst).

Abspielen: abcjs-Synth mit Klavier-Samples aus `public/soundfont/` (kein fremder Server), nur Melodie
(`chordsOff`), Markierung der klingenden Note über `TimingCallbacks`; `stopAbc()` beim Liedwechsel und
beim Verlassen des Spielmodus. Offline: `vite.config.js` schreibt beim Bauen `lazy-files.json` (alle per
`import()` geladenen Bausteine), `pwa.js` meldet sie dem Service Worker mit – so liegt abcjs nach dem
ersten Besuch bereit, auch wenn noch nie Noten gezeigt wurden. Die Samples landen beim ersten ▶ im Cache.

Export: `transposeChordPro` lässt Tab- und Notenabschnitte unverändert; Noten ohne eigenes `K:` bekommen
beim Transponieren die ursprüngliche Tonart ausdrücklich (sonst läsen sie sich mit der neuen `{key}`
falsch). Der Text-Export („Akkorde über dem Text“) lässt Noten weg.

Melodie → Harp-Tabs: `core/harp-melody.js` liest Töne (MIDI) und Silben aus dem ABC-Text (eigener kleiner
Leser: Tonart und Versetzungszeichen je Takt, Bindebögen, Akkorde aus Noten, Verzierungen und Vorschläge
überspringen), ordnet jedem Ton einen Kanal der Richter-Harp zu (Tabelle der C-Harp, andere Tonarten um
−5…+6 Halbtöne verschoben; blasen/ziehen vor Bending vor Overblow), verschiebt die Melodie bei Bedarf um
Oktaven und bewertet alle 12 Harp-Tonarten (`rankHarpKeys`). `ui/harp-from-notes.js` hängt den Knopf
„Harp“ an jeden Notenabschnitt der Vorschau, zeigt Auswahl und Ergebnis und fügt es über `insertText`
(snippets.js) hinter `{end_of_abc}` ein – so bleibt Rückgängig im Editor möglich.

Noten holen (2.5): `core/musicxml.js` wandelt MusicXML (score-partwise) ohne fremde Bibliothek in ABC um –
`DOMParser`, eine Spur (die mit Liedtext), davon Stimme 1 und Notensystem 1; Längen relativ zu `L:1/8`,
Versetzungszeichen gegen Tonart und Takt gerechnet (MusicXML gibt die klingende Tonhöhe an), Akkordsymbole
aus `<harmony>`, Silben aus `<lyric number="1">` (gebundene Folgenoten ohne Silbe, wie beim Harp-Leser),
Balken aus `<beam>`, Zeilen nach `<print new-system>` oder je 4 Takte. `.mxl` packt `readMxl` aus (ZIP-
Verzeichnis lesen, `DecompressionStream('deflate-raw')`). `core/abc-import.js` trennt ABC-Stücke, räumt
den Kopf auf (`abcForSong`), erkennt Notentext (`looksLikeNotes`) und setzt den Abschnitt samt fehlender
Liedinfo in einem Schritt in den Text (`placeNotes`). `ui/notes-import.js` ist der Dialog; er ersetzt den
ganzen Editortext über `insertText`, damit ein Strg+Z alles zurücknimmt.

