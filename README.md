# Liederbuch (PWA)

Persönliches Gitarren-Liederbuch. Lieder werden als ChordPro gespeichert.

Was sich in welcher Version geändert hat: [CHANGELOG.md](CHANGELOG.md).
Wie die App aufgebaut ist: [docs/architektur.md](docs/architektur.md), alle Module und Funktionen: [docs/api/](docs/api/README.md).

## Starten

Einmalig [Node.js](https://nodejs.org) (LTS) installieren, dann im Projektordner:

    npm install        # einmalig: holt Vite
    npm run dev        # Entwicklungsserver, lädt bei Änderungen automatisch neu

- App: http://localhost:5173/
- Tests: http://localhost:5173/tests/ – oder ohne Browserfenster `npm test` (braucht Chrome oder Edge;
  prüft zusätzlich, dass die Kopfleiste auf Handy-Breite nicht über den Rand ragt)
- Druck-Demo mit Beispielliedern: http://localhost:5173/tests/print-demo.html (`?columns=2&paper=A5&chorus=indent`)

## Installieren und offline nutzen

Die App ist eine PWA: Nach dem ersten Öffnen funktioniert sie komplett ohne Internet.
Lieder liegen lokal im Browser (IndexedDB), App-Dateien im Cache des Service Workers.

- **Windows/Mac (Chrome, Edge):** Knopf „App installieren“ in der Werkzeugleiste
  oder das Installieren-Symbol in der Adressleiste.
- **Android (Chrome):** Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
- **iPhone/iPad (Safari):** unten ••• → „Teilen“ (ältere iOS: gleich das Teilen-Symbol) → nach unten
  wischen → „Zum Home-Bildschirm“. Fehlt der Eintrag: „Aktionen bearbeiten …“. Nur in Safari bzw. Chrome,
  nicht im eingebauten Browser anderer Apps (Link aus WhatsApp, Mail …).
- In der App zeigt **⋯ → Installieren** die passenden Schritte für das Gerät, wenn der Browser die
  Installation nicht selbst anbietet (immer auf iPhone/iPad).

Für Handy und Tablet muss die App über **HTTPS** erreichbar sein (localhost geht nur am
selben Rechner). `npm run build` legt die fertige App in den Ordner `dist/` – dessen Inhalt
passt auf jeden statischen Webspace (NAS, Netlify per Drag & Drop …), die Adresse ist egal.
Ausprobieren vor dem Hochladen: `npm run preview` (http://localhost:4173/).
**GitHub Pages** baut und veröffentlicht nach jedem Push auf `main` von selbst
(`.github/workflows/deploy.yml`; einmalig unter *Settings → Pages → Source* „GitHub Actions“ wählen).

**Fertige App zum Herunterladen:** Jeder Push auf `main` legt die gebaute App als `liederbuch.zip`
in ein [Release](https://github.com/Janschke0815/Liederbuch/releases) (`v<Version>`, Beschreibung
aus dem Changelog). Die neueste liegt immer unter

    https://github.com/Janschke0815/Liederbuch/releases/latest/download/liederbuch.zip

Eine NAS kann sich damit selbst aktuell halten: `tools/nas-update.sh` holt die ZIP regelmäßig und
entpackt sie in den Web-Ordner (Einrichtung: [docs/webdav-qnap.md](docs/webdav-qnap.md#app-automatisch-aktuell-halten)).

Jedes Gerät hat sein eigenes Liederbuch. Übertragen: auf Gerät A „Sichern“, auf Gerät B
„Datei öffnen …“ (wird zusammengeführt, neuere Fassung gewinnt).

**Sichern** lädt eine ZIP-Datei herunter (`Liederbuch-2026-11-16.zip`), die auch **ohne die App
lesbar** ist – Windows öffnet sie per Doppelklick wie einen Ordner:

    Lieder/<Titel - Interpret>.cho     jedes Lied als ChordPro-Datei (wie unter „Bearbeiten“,
                                       Transposition/Notiz als {transpose: …} / {x_notiz: …})
    Setlisten/<Name>.txt               eine Zeile pro Lied (Dateiname)
    liederbuch-sicherung.json          vollständig inkl. Papierkorb und Änderungszeiten
    LIESMICH.txt

Zum Wiederherstellen die ZIP-Datei mit „Datei öffnen …“ wählen:

1. Die App übernimmt die JSON-Datei (Lieder, Setlisten, Papierkorb; vorhandene Lieder nur, wenn
   die Sicherung neuer ist).
2. Dann gleicht sie die `.cho`- und `.txt`-Dateien ab – mit der JSON bzw., wenn keine darin ist, mit
   dem aktuellen Liederbuch. **Von Hand geänderte Dateien gewinnen** (Liedtext, `{transpose}`,
   `{x_notiz}` … bzw. Setlisten), **neue `.cho`-Dateien** werden neue Lieder, gleichnamige werden
   aktualisiert. Gelöschte Dateien löschen nichts; dieselbe ZIP zweimal zu öffnen erzeugt keine
   Doppel.

So lässt sich eine Sicherung entpacken, im Editor bearbeiten, wieder packen und öffnen – oder es
lassen sich Lieder aus anderen ChordPro-Programmen als ZIP einlesen. Ältere Sicherungen (`.json`)
lassen sich weiter öffnen.

Updates: Der Service Worker lädt bei Verbindung immer die aktuelle Version („Netz zuerst“)
und fällt nur offline oder bei sehr langsamem Netz (> 3,5 s) auf den Cache zurück.

## Bedienung

- **Rechtsklick** (Handy/Tablet: **lange drücken**) öffnet überall passende Optionen:
  - Lied in der Liste: Öffnen, Bearbeiten, Spielen, zur Setliste hinzufügen (auch neue),
    Duplizieren, Teilen, Drucken/PDF, Löschen
  - Vorschau: Transponieren, Originaltonart, Schreibweise, Capo-Hilfe, Spielen, Griffbilder,
    Größe, zur Setliste, Teilen, Drucken
  - Setliste: Öffnen, Spielen, Duplizieren, Löschen; Eintrag: Ab hier spielen, Verschieben,
    Notiz & Transposition, Entfernen
  - Menüs lassen sich auch mit der Tastatur bedienen (Menütaste / Umschalt+F10, Pfeile, Enter, Esc).
- **Kopfleiste:** oben rechts stehen *Einfügen*, *Drucken* und *Live* beschriftet, alles Weitere im Menü
  **⋯** (Datei öffnen, Lied teilen, Sichern, Papierkorb, Einstellungen …) – am Handy steht alles im Menü.
  **Anpassen:** ⋯ → *Leiste anpassen …* (Häkchen = in der Leiste, ↑/↓ = Reihenfolge) oder Rechtsklick auf
  einen Menüeintrag bzw. Knopf (*An die Leiste anheften*, *Nach links/rechts*). Wird es eng, zeigt die Leiste
  nur Symbole, dann rutschen die letzten Knöpfe zurück ins Menü.
- **Doppelklick** auf ein Lied startet den Spielmodus, **Entf** löscht das markierte Lied (mit Rückgängig).
- **Bereiche einklappen** (Laptop/PC): kleine Pfeile ‹ › auf den Trennlinien klappen **Liederliste**
  (Strg+B), **Editor** (Strg+E) oder **Vorschau** ein; eingeklappt bleibt eine schmale Leiste mit dem Namen,
  ein Klick darauf klappt wieder auf. Editor und Vorschau sind nie beide zu; die Wahl merkt sich die App.
- **Spaltenbreiten** (breiter Bildschirm): die Trennlinie rechts neben der Liederliste bzw. dem Editor
  ziehen; Doppelklick stellt die Standardbreite wieder her, mit Tab angewählt geht es auch mit ← / →.
  Die Breiten bleiben auf dem Gerät gespeichert.
- **Bausteine** über dem Editor: Akkord, Strophe, Refrain, Bridge, Refrain wiederholen, Hinweis. Markierter Text wird eingeschlossen.
- **Dateien** einfach ins Fenster ziehen, um sie zu importieren.
- **Löschen** lässt sich in der Meldung unten rückgängig machen.
- **Mehrere Lieder auf einmal:** Symbol ☑ über der Liste, *Auswählen* im Rechtsklick-/Lang-drück-Menü eines
  Liedes oder am PC **Strg+Klick** (Umschalt+Klick wählt einen Bereich). Unten erscheint eine Leiste mit der
  Anzahl, *Alle*, **Aktionen** (*In anderes Liederbuch kopieren* – Vorhandenes wird übersprungen –, *Zur
  Setliste hinzufügen*, *Drucken / PDF*, *Teilen* – Teilen-Menü des Geräts, ChordPro-Dateien als ZIP oder
  alle als Text kopieren –, *Löschen*) und 🗑 (Entf). Ein einzelnes Lied kommt auch über sein
  Rechtsklick-/Lang-drück-Menü **In anderes Liederbuch**. Gelöschte gehen in den Papierkorb, „Rückgängig“ holt sie
  zurück. Esc oder ✕ beendet die Auswahl.
- **Kopf der Liste** (Suche, „Was kann ich spielen?“, Tags) gleitet beim Runterscrollen weg und beim
  Hochscrollen sofort wieder herein – ohne dass die Liste nach oben springt.
- **Sortieren** (über der Liste): nach Titel, Interpret, zuletzt geändert, zuletzt gespielt, **oft gespielt** oder –
  sobald Lieder Nummern bzw. ein Jahr haben – nach **Nummer** oder **Jahr** (gegliedert nach Jahrzehnten, „1970er“); der Knopf daneben zeigt und dreht die Richtung (*A–Z* / *Z–A* bzw.
  *neueste zuerst* / *älteste zuerst*).
- **Statistik:** Bei *Oft gespielt* steht an jedem Lied, wie oft es im Spielmodus geöffnet wurde („12× gespielt“,
  „noch nie gespielt“) – so findet man Dauerbrenner und vergessene Lieder. Erneut gezählt wird ein Lied erst nach einer
  Stunde (Hin- und Herblättern zählt nicht). Die Zahlen bleiben auf dem jeweiligen Gerät.
- **🎲 Zufälliges Lied** (neben der Sortierung): öffnet ein zufälliges Lied aus der Liste, wie sie gerade
  gefiltert ist (Suche, Tag, „Was kann ich spielen?“) – z. B. „Überrasch uns“ am Lagerfeuer.
- **Suche**: findet Titel, Interpret, Tags und Liedtext; eine **Liednummer** („34“) steht ganz oben, und
  **Anfangsbuchstaben** finden Titel oder erste Zeile („ctf“ → *Come Thou Fount*, „crt“ → *Country roads,
  take me home*). **„Tonart G“** zeigt alle Lieder in G (wie gespielt, also mit gespeicherter Transposition;
  ohne Angabe zählt der erste Akkord) – praktisch, um Lieder für eine Mundharmonika zu finden. Beim Tippen von
  „Ton…“ schlägt das Feld die vorhandenen Tonarten vor; weitere Wörter suchen darin weiter („Tonart G Beatles“).
  **Tippfehler** stören nicht: Passt kein Titel, Interpret oder Tag genau, zeigt die Liste darunter
  „Ähnlich geschrieben“ – „Amazng Grase“ findet *Amazing Grace*, „Leonhard Coen“ *Hallelujah*. Je Wort
  sind ein (ab 8 Buchstaben zwei) Fehler erlaubt, Wörter bis 3 Buchstaben müssen stimmen
  (`src/core/fuzzy.js`).
  Findet auch das nichts, sucht **Enter** (oder „Gründlicher suchen“ unter der Liste) noch gründlicher:
  mehr Tippfehler, Vergleich **nach Klang** („Rapsodie“ = *Rhapsody*, „Valser“ = *Walzer*), im **ganzen
  Liedtext**, fehlende Leerzeichen („westvirginia“), und bei drei und mehr Wörtern darf eines ganz falsch
  sein. Das darf einen Moment dauern; das nächste Enter öffnet den besten Treffer.
- **Doppelte Lieder**: Beim Einfügen, über das Lesezeichen und beim Öffnen von Dateien fragt die App
  nach, wenn es Titel und Interpret schon gibt – überspringen, vorhandenes ersetzen oder als Kopie anlegen.
- **ZIP öffnen** zeigt danach, welche Lieder und Setlisten geändert oder neu angelegt wurden.
- **Tastenkürzel**: Taste **?** oder Menü → Tastenkürzel zeigt alle auf einen Blick.

| Taste | Wirkung |
|---|---|
| Strg+K | Suchen |
| ↑ / ↓ in der Liste | vorheriges / nächstes Lied |
| + / − | Halbton höher / tiefer (außerhalb des Editors) |
| Strg+E | Editor ein-/ausblenden |
| Strg+B | Liederliste ein-/ausblenden |
| Strg+S | sofort speichern (sonst automatisch) |
| Strg+Z / Strg+Y | Rückgängig / Wiederholen (Liedtext; auch Strg+Umschalt+Z) – ebenso die Knöpfe ↶ ↷ über dem Editor |
| Strg+P | Drucken |
| F | Spielmodus |
| M | Metronom an/aus |
| ? | Übersicht der Tastenkürzel |
| Enter | im Dialog: bestätigen (roter Knopf); in großen Textfeldern Strg+Enter |
| Alt+A / S / R / B / T / N / C / W / H | im Editor: Akkord, Strophe, Refrain, Bridge, Tab, Noten, ↻ Refrain, 2×, Hinweis |

## Einfache Ansicht und Expertenmodus

Zum Anfangen blendet die App aus, was Fachwissen braucht oder nur für Feineinstellungen da ist – nicht,
was nützlich und selbsterklärend ist. Alles Weitere schaltet **Einstellungen → App → Expertenmodus** ein
(auch über **⋯ → Mehr Funktionen …** und den Hinweis in „So geht's los“). Der Schalter wirkt sofort.

- **Immer da (auch für Anfänger):** Lieder schreiben, einfügen, ansehen, transponieren, spielen, drucken;
  Liedinfo mit Titel, Interpret, Tonart, Capo, Capo-Hilfe, Tags und Notiz; Bausteine Akkord, Strophe,
  Refrain, Bridge, Hinweis und Hilfe; Speichern-Knopf; „Was kann ich spielen?“, Sortierung, Tag-Leiste;
  Live-Modus; mehrere Liederbücher und „Alle Liederbücher“; Abgleich über Google Drive oder Dropbox; Teilen zum Mitbearbeiten
  und nur zum Lesen (Abo); Duplizieren; alle Schalter unter „Anzeigen“; Druck-Einstellungen Papier,
  Spalten, Seitenzahlen.
- **Nur im Expertenmodus:** Setlisten; Noten (Einstellungen und Baustein); Metronom, Takt, Tempo, Dauer
  Spalten, Nr. und Ablauf in der Liedinfo; „Nummerieren“ im Druckdialog; ♯/♭-Schreibweise; Bausteine Tab, ↻ Refrain und 2×; Mehrfachauswahl;
  WebDAV/Nextcloud; Liederbücher aus dem eigenen Drive wiederfinden; Lesezeichen „Ins Liederbuch“;
  Doppelseiten, Reihenfolge, Rand, Druckschrift und 📌 im Druckdialog; Seitenrand und Gestaltung von
  Titel & Interpret in den Einstellungen; Schrift der Akkorde; Tastenkürzel-Übersicht und Leiste
  anpassen; im Spielmodus ♯/♭, Metronom und zwei Spalten.
- **Mundharmonika** ist ein eigener Schalter daneben (auch „So geht's los“ → *Mit Mundharmonika starten*).
  Harp-Tabs werden standardmäßig nicht angezeigt; der Schalter schaltet ihre Anzeige mit ein, dazu
  Harp-Hilfe, „Melodie als Harp-Tabs“ und Farbe der Harp-Tabs.
- **Der Expertenmodus versteckt nur Werkzeuge, nie Inhalte:** Noten oder Tags in einem Lied bleiben
  sichtbar. Einladungs-, Abo- und Live-Links funktionieren immer. Tastenkürzel gelten weiter.
- **Nach dem Update** behält, wer die App schon nutzt (eigene Lieder, Setlisten, weitere Liederbücher,
  Cloud), alle Funktionen; Mundharmonika ist an, wenn ein Lied Harp-Tabs hat. Neue Nutzer starten mit der
  einfachen Ansicht.

## ChordPro-Syntax (Kurzüberblick)

Die vollständige Übersicht öffnet der Knopf **?** über dem Editor. Die Knöpfe daneben
(Akkord, Strophe, Refrain, Bridge, **Tab**, **Noten**, Refrain-Verweis, 2×, Hinweis) fügen das Meiste ein.

    {title: Clementine}          {artist: …}   {key: C}   {capo: 2}   {time: 3/4}   {tempo: 96}
    In a [C]cavern, [G]canyon    Akkord vor der Silbe; [*Riff] = Anmerkung; [-4] = Mundharmonika
    {start_of_verse: Strophe 1} … {end_of_verse}     ebenso chorus, bridge, part, tab, grid
    {chorus}                     Refrain hier wiederholen (Vorschau/Spielmodus: ganz, Druck: Verweis)
    Zeile (2×)   {start_of_chorus: Refrain 2×}   {start_of_repeat: 3×} … {end_of_repeat}
    {comment: leise}   {new_page}   {column_break}   # Notiz (nur im Editor)
    {define: G base-fret 1 frets 3 x 0 0 3 3}   eigener Griff fürs Griffbild (auch {define: G 1 3 x 0 0 3 3})
    {start_of_abc: label="Melodie"} … {end_of_abc}   Noten in ABC-Notation (kurz {soa} / {eoa})

Der Knopf **Tab** rahmt markierten Text als Gitarren-Tab ein; ohne Markierung fügt er ein leeres
Griffbrett ein, das schon markiert ist – ein kopierter Tab ersetzt es direkt mit Strg+V.

## Einfügen aus Ultimate Guitar & Co.

Text einfach mit **Strg+V** irgendwo in die App einfügen (oder Menü → Text einfügen). Erkannt
werden:

- **Titel und Interpret** aus der Kopfzeile: „Wonderwall Chords by Oasis“, „Oasis – Wonderwall“,
  „Title: … / Artist: …“ oder zwei kurze Zeilen über dem Lied. Die Felder im Dialog
  überschreiben die Erkennung.
- **Füllwerk** der Webseite („Difficulty: …“, „Author …“) fällt weg; Capo, Tonart, Takt, Tempo
  werden übernommen.
- **Mehrere Lieder auf einmal**: getrennt durch eine Linie `---` oder eine neue
  „… Chords by …“-Zeile – der Dialog zeigt alle und legt sie zusammen an.
- **ChordPro** wird erkannt und unverändert übernommen (mehrere Lieder mit `{new_song}`).

### Aus Bild oder PDF

Ein Liedblatt als **Foto, Scan, Bildschirmfoto oder PDF** wird ebenfalls ein Lied: im Einfügen-Dialog
**Aus Bild oder PDF …** (am Handy bietet das auch die Kamera an), die Datei ins Fenster ziehen, über
*Datei öffnen …* wählen oder ein Bildschirmfoto mit **Strg+V** in die App einfügen. Die App liest den Text,
setzt jeden Akkord über den Buchstaben, über dem er auf dem Blatt steht, und zeigt das Ergebnis im
Einfügen-Dialog – dort prüfen und korrigieren, dann anlegen. Mehrere Dateien werden mehrere Lieder.

- **PDF mit Text** (aus Ultimate Guitar, Word, anderen Programmen): wird direkt gelesen und ist genau
  (pdf.js). Seitenzahlen fallen weg, mehrere Seiten werden aneinandergehängt.
- **Foto, Scan, PDF ohne Text:** Texterkennung (Tesseract, Deutsch und Englisch). Blatt gerade und hell
  aufnehmen; die Akkorde danach besonders prüfen – kleine oder verschnörkelte Schrift wird leicht falsch
  gelesen; offensichtliche Lesefehler in Akkordzeilen („(“ oder „[0“ statt „C“, „am“) richtet die App.
- **Zwei Spalten** auf einer Seite (wie in vielen Liederbüchern) erkennt die App an der senkrechten Lücke in
  der Mitte: erst die linke Spalte von oben nach unten, dann die rechte; Titel und Interpret darüber bleiben oben.
- **Notenblätter** (Noten mit Akkorden darüber, Silbentext darunter) erkennt die App an den Notenlinien. Sie
  liest die Akkorde über jeder Notenzeile einzeln, fügt Silben zu Wörtern zusammen („Al - most“ → „Almost“) und
  gibt mehrere Strophen unter den Noten nacheinander aus, jede mit ihren Akkorden; bei eng gesetzten Blättern
  bleibt mehr zu korrigieren.
- **Melodie aus Notenblättern:** Die App liest auch die Noten selbst (einstimmig, Violinschlüssel) und hängt sie
  als Notenabschnitt „Melodie (erkannt, bitte prüfen)“ ans Lied: Tonhöhe aus der Lage auf den Linien, Dauer aus
  Notenkopf, Hals, Fähnchen bzw. Balken und Punkt, dazu Taktstriche, Pausen, Vorzeichen und Tonart; die Taktart
  wird aus den Takten geschätzt. Bei sauber gedruckten, einfachen Melodien stimmt das meiste, sonst ist es ein
  Gerüst zum Korrigieren (Vorschau zeichnet und spielt die Noten). Haltebögen und Triolen erkennt sie nicht.
- **Liedtext unter den Noten** kommt mit in die Noten: jede Silbe unter ihre Note (ABC-Zeile `w:`), mehrere
  Strophen als mehrere Textzeilen.
- **Noten prüfen:** Nach dem Lesen zeigt die App das Bild mit den erkannten Notenzeilen (blau = Melodie) und
  Noten. Schlüssel antippen wählt eine Notenzeile als Melodie oder nimmt sie heraus (bei mehrstimmigen Sätzen
  ist zunächst die oberste Stimme gewählt). Unter **Stimmen** wählst du bei mehrstimmigen Sätzen eine andere
  Stimme oder mehrere zugleich – mehrere kommen als mehrstimmige Noten (ABC mit `V:1`, `V:2` …) ins Lied, je
  Stimme mit ihrem Schlüssel (Violin-, Alt- oder Bassschlüssel, erkannt und änderbar). Note antippen und ändern: höher/tiefer, Länge, Punkt, Vorzeichen,
  Pause, löschen, Note oder Taktstrich einfügen – mit Knöpfen oder Tasten (↑ ↓ ← →, 1 2 4 8 6, ., #, B, N, P,
  +, |, Entf). Darunter stehen die Noten sofort wie im Lied. „Übernehmen“ setzt sie ins Lied, „Ohne Noten
  weiter“ nur den Text.
- **Fotos:** Kontrast passt sich dem Licht an, schräge und leicht gewölbte Notenzeilen werden verfolgt, kleine
  Bilder vorher vergrößert.
- Alles läuft im Browser auf dem Gerät, nichts geht ins Netz. Die Texterkennung (gut 8 MB) kommt beim ersten
  Foto aus der App selbst (`ocr/`, kein fremder Server) und ist danach offline da.
- Logik: `src/formats/page-layout.js` (Wörter mit Lage → „Akkorde über dem Text“), Oberfläche
  `src/ui/scan-import.js`.

### Lesezeichen „Ins Liederbuch“

Noch schneller: Im Einfügen-Dialog **„Direkt von Ultimate Guitar …“** zeigt einen
Knopf, den man in die Lesezeichenleiste zieht (am Handy: „Code kopieren“ und als Adresse eines
Lesezeichens einfügen). Auf einer Liedseite von Ultimate Guitar angeklickt, öffnet es das
Liederbuch mit dem fertig ausgefüllten Einfügen-Dialog – **Titel, Interpret, Capo, Tonart, Tempo**
und Stimmung (wenn nicht Standard) inklusive. Angelegt wird erst nach dem Bestätigen.

- Es liest nur die Seite, die man gerade selbst ansieht – kein automatischer Abruf, kein Server.
  Die Daten stehen kurz hinter `#ug=` in der Adresse und gehen nicht ins Netz.
- Ein **Takt** kommt nur mit, wenn er im Liedtext steht; Ultimate Guitar speichert ihn nicht.
- Auf anderen Seiten: Liedtext markieren, dann das Lesezeichen anklicken.
- In der Ultimate-Guitar-App geht es nicht – das Lied im Browser öffnen.
- **Installierte App am PC (Chrome, Edge):** Im Dialog „In der installierten App öffnen“ ankreuzen,
  dann den Knopf ziehen – das Lied landet im App-Fenster statt in einem neuen Browser-Tab (ist es
  schon offen, kommt es dort an). Dafür meldet die App die eigene Adressart `web+liederbuch:` an
  (Manifest `protocol_handlers`); beim ersten Klick fragt der Browser „Liederbuch öffnen?“. Das
  Häkchen ist vorbelegt, wenn die App auf dem PC schon einmal installiert lief. Wer die App schon
  vor 2.14.1 installiert hatte: einmal die App öffnen, damit der Browser die neue Adressart lernt.
- Das Lesezeichen öffnet die Adresse, von der aus es eingerichtet wurde – also am besten in der
  Online-Version (GitHub Pages) einrichten, nicht unter `localhost`.
- Ändert Ultimate Guitar den Aufbau seiner Seiten, nimmt das Lesezeichen den markierten bzw.
  sichtbaren Liedtext; die Umwandlung steckt in der App (`src/core/ug-bookmarklet.js`), das
  Lesezeichen muss für Verbesserungen nicht neu angelegt werden.

## Spielmodus

Knopf **Spielen** über der Vorschau (oder Taste **F**): Vollbild nur mit dem Lied, der
Bildschirm bleibt an. **Automatisch scrollen** läuft so, dass das Lied in seiner Dauer
(`{duration: 3:20}`, sonst 3 Minuten) einmal durchläuft; mit − / + schneller oder langsamer,
Geschwindigkeit und Schriftgröße werden pro Lied gemerkt. Tippen aufs Lied blendet die Leiste
ein/aus, **waagerecht wischen** wechselt das Lied (nach links = nächstes, nach rechts = voriges – wie
→ / ←). Am Handy stehen nur Schließen, Liedwechsel, Titel und Start/Stopp in der Leiste, alles
Weitere unter **⋯**. Bei einer Setliste steht unter dem Titel die Position und das nächste Lied
(„3 / 12 · Nächstes: …“).

**Transponieren im Spielmodus** (2.6.1, unter **⋯**): **− / +** ändert die Tonart, ein Tipp auf die Zahl führt
zurück zur Originaltonart, **♯/♭** schaltet die Schreibweise (automatisch → ♯ → ♭). Gespeichert wird wie in
der Vorschau mit dem Lied; kommt die Tonart aus einer Setliste, gilt die Änderung nur für diesen Durchgang.

| Taste / Pedal | Wirkung |
|---|---|
| Bild↓ / ↓ | eine Seite weiter, am Ende: nächstes Lied |
| Bild↑ / ↑ | eine Seite zurück, am Anfang: voriges Lied |
| → / ←, wischen | nächstes / voriges Lied – zweispaltig: eine Doppelseite weiter / zurück |
| Leertaste / Enter | automatisches Scrollen an/aus |
| + / − | Schrift größer / kleiner |
| > / < | schneller / langsamer scrollen |
| S | zwei Spalten nebeneinander (seitenweise) |
| G | Griffbilder ein/aus |
| H | Mundharmonika-Tabs ein/aus (nur bei Liedern mit solchen Tabs) |
| T | Gitarren-Tabs ein/aus (nur bei Liedern mit Tab-Abschnitt) |
| M | Metronom |
| N | Nachtmodus (dunkel) |
| Esc | Spielmodus beenden |

**Zwei Spalten** (Symbol in der Leiste oder Taste S), ideal für Tablets im Querformat: Das Lied
fließt in Spalten von Bildschirmhöhe, je zwei nebeneinander; Blättern schiebt um eine
Doppelseite weiter, automatisch im Liedtempo. **Von Hand umblättern:** rechts bzw. links ins Lied
tippen, waagerecht wischen (nach links = weiter), die Pfeile ‹ › an den Rändern, Mausrad/Touchpad
oder die Tasten Bild↓/Bild↑, ↓/↑ und →/← (auch per Bluetooth-Pedal); nach der letzten Seite
geht es zum nächsten Lied. **Griffbilder** lassen sich hier direkt ein- und
ausschalten (gleiche Einstellung wie unter Einstellungen → Anzeigen), ebenso die Gitarren-Akkorde
(**Akk.** bzw. Taste A).

Bluetooth-Fußpedale („Page Turner“) senden meist Bild↑/↓ oder Pfeiltasten und funktionieren
damit ohne Einrichtung. Sendet ein Pedal →/←, wechselt es einspaltig das Lied und blättert zweispaltig um. Geblättert wird in der Reihenfolge der Liederliste (ggf. gefiltert).

## Live-Modus (Lagerfeuer)

Einer singt vor und wählt die Lieder – alle anderen sehen sie sofort auf ihrem Handy, mit Akkorden in der
richtigen Tonart. Menü **⋯ → Live-Modus**.

- **Vorsingen:** *Live starten* zeigt einen **QR-Code** und einen Code (z. B. `K7MQ-2XPA`); *Link kopieren*
  bzw. *Teilen* schickt den Beitritts-Link z. B. in den Gruppen-Chat. Danach geht jedes Lied, das du öffnest
  oder im Spielmodus zeigst, an alle – auch Änderungen am Text und die Tonart (bei Setlisten deren Tonart).
  Oben zeigt **LIVE · 3**, dass es läuft und wie viele mitsingen; ein Tipp darauf öffnet Code und QR-Code
  wieder. Lädt man die Seite neu, läuft der Raum mit demselben Code weiter. Läuft die App nur lokal
  (`localhost`, Heimnetz), führt der Link zur öffentlichen App; der Raum ist derselbe.
- **Mitsingen:** QR-Code mit der Handy-Kamera scannen (öffnet die App und tritt bei) oder den Code unter
  ⋯ → Live-Modus eingeben. Ein eigenes Liederbuch oder Konto braucht man nicht – das Lied wird mitgeschickt
  und erscheint im Spielmodus. Dort: **−/+** transponiert zusätzlich nur für dich (z. B. mit Capo),
  **Übernehmen** legt das Lied in dein eigenes Liederbuch. Spielmodus schließen = Live-Modus verlassen.
- **Technik:** Alle Geräte brauchen Internet (mobile Daten reichen). Die Lieder gehen Ende-zu-Ende
  verschlüsselt (AES-GCM, Schlüssel aus dem Raum-Code) über zwei öffentliche MQTT-Server (HiveMQ, EMQX)
  parallel; die sehen nur verschlüsselte Daten und IP-Adressen. Das letzte Lied heben sie auf, damit
  Nachzügler es sofort sehen. Kein eigener Server, kein Konto. Code: `src/live/` und `src/live-ui.js`.

## Setlisten

Reiter **Setlisten** in der linken Spalte: Lieder in fester Reihenfolge, z. B. für einen
Auftritt. Lieder über „Lied hinzufügen …“ suchen und anklicken; Reihenfolge per Ziehen oder
über **⋯** (nach oben/unten). Unter **⋯** gibt es pro Eintrag eine **Notiz** (z. B. „Capo 2“,
erscheint im Spielmodus) und eine **eigene Transposition** nur für diese Setliste.
**Spielen** startet den Spielmodus in Setlisten-Reihenfolge, **Drucken** druckt genau diese
Lieder in dieser Reihenfolge. Setlisten werden mit synchronisiert – in gemeinsamen
Liederbüchern sieht die ganze Band dieselben Setlisten.

Neben dem Namen: **Datum** (z. B. des Auftritts) und **📌 Anheften**. Die Übersicht zeigt angeheftete
Setlisten oben, dann die mit Datum (neueste zuerst), dann die übrigen alphabetisch. **🎲 Mischen** bringt
die Lieder in zufällige Reihenfolge (mit *Rückgängig*). In der Setlisten-Datei stehen Datum und Anheften als
Kommentarzeilen (`# Datum: 2026-12-24`, `# Angeheftet`).

**Einträge ohne Lied** wie „Pause“, „Ansage“ oder „Gitarre umstimmen“: in „Lied hinzufügen …“ den Text tippen und
**+ „…“ als Eintrag ohne Lied** wählen. Sie stehen kursiv zwischen den Liedern (ohne Nummer) und lassen sich
verschieben und ändern wie Lieder. Im Spielmodus erscheinen sie als Hinweis beim folgenden Lied („Davor: Pause“).
In der Setlisten-Datei stehen sie in eckigen Klammern (`[Pause]`).

## Akkorde per Antippen

- **Handy:** *Bearbeiten* → **Text | Akkorde** (kleiner Umschalter hinter dem „?“ in der Knopfleiste). Unter *Akkorde* steht das Lied wie in der Vorschau;
  die antippbaren Zeilen sind leicht unterstrichen. Die App merkt sich, was zuletzt gewählt war.
- **PC:** Knopf **[A] Akkorde** in der Leiste über der Vorschau; oben erscheint der Hinweis mit **Fertig**.
- Im selben Modus lassen sich auch Harp-Tabs setzen (mit Schalter *Mundharmonika*) und **Noten ändern** – eine
  Note antippen, knapp daneben reicht.
- **Zeilen ohne Text** (Intro, Solo): Ein Tipp gilt genau der Stelle, die Auswahl zeigt „Stelle 3 von 8“ und was
  dort schon steht („über Harp -5“). Ein Tipp in die leere Akkord-Reihe über einem Tab setzt dort einen Akkord.
  **◀ ▶** schieben einen Akkord bzw. Tab eine Stelle weiter; steht dort einer derselben Art, **tauschen** beide
  (nichts geht verloren). Am Anfang bzw. Ende entsteht eine neue Stelle.
- **Schneller setzen** (2.15.8): Die Auswahl zeigt neben den Akkorden des Liedes **gestrichelt die üblichen
  Akkorde seiner Tonart** (bei G: D, Em, Am, Bm …). **anderer Akkord …** öffnet **Tasten**: Grundton antippen
  (C … B, ♯/♭), dann die Art (Dur, m, 7, m7, maj7, sus4 …) – Tippen nur noch für Exoten wie D/F♯.
- **Akkorde wie Strophe 1:** Hat ein Abschnitt noch keine Akkorde, ein früherer derselben Art (Strophe,
  Refrain …) aber schon, steht in der Auswahl **„Akkorde wie „Strophe 1“ übernehmen“** – alle auf einmal, Zeile
  für Zeile an dieselbe Silbe (so passen sie zur Melodie). Vorhandene bleiben; danach kurz prüfen.
- **Im Texteditor** steht über dem Text eine **Akkord-Leiste** mit denselben Akkorden: ein Tipp fügt `[G]` an
  der Schreibmarke ein (in leere Klammern `[]` nur den Namen).

Ein Tipp auf ein Wort setzt den Akkord **vor das Wort** (bei „Gas-o-line“ vor die getippte Silbe); steht im
Wort schon ein Akkord, wird dieser ausgewählt. Ein roter Strich zeigt die Einfügestelle, mit **◀ ▶** rückt
sie um einen Buchstaben. Die Auswahl bietet die **Akkorde des Liedes**, **anderer Akkord …** (z. B. `Em7`,
`D/F#`) und – wenn dort einer steht – **entfernen**. Der Akkord kommt als `[G]` in den Text; „Rückgängig“
in der Meldung macht es ungeschehen. Transponiert wählt man in der angezeigten Tonart, geschrieben wird
zurücktransponiert. Nicht in Nur-Lesen-Büchern. Logik: `src/core/chord-place.js`.

**Anfassen, verschieben, ziehen** (2.13): Ein angeklickter Akkord bzw. Harp-Tab ist ausgewählt – **◀ ▶** (am PC
auch ← →) verschieben **ihn** um einen Buchstaben (ohne Akkord an der Stelle nur die Einfügestelle), **Entf**
löscht ihn. Mit Maus oder Finger lässt er sich auch **ziehen**, in dieselbe oder eine andere Zeile; ein roter
Strich zeigt das Ziel.

**Text ändern** (2.13): oben in der Auswahl **✎ Text**, am PC auch Doppelklick auf den Liedtext. Die Zeile steht
in einem Feld, das angetippte Wort ist markiert; **Übernehmen** (Enter) ändert sie. Akkorde und Tabs bleiben an
ihren Buchstaben („Oh my [C]darling“ → „Oh my dear [C]darling“); wird das Wort unter einem Akkord ersetzt, steht
er am Anfang des neuen. Dazu **＋ neue Zeile darunter** (danach gleich Akkorde antippen) und **Zeile löschen**;
ein leeres Feld löscht die Zeile ebenfalls. Esc führt zurück zur Akkord-Auswahl.

**Harp-Tabs** gehen genauso: oben in der Auswahl **Akkord | Harp** umschalten (ein angetippter Harp-Tab öffnet
gleich „Harp“). Dort stehen die Harp-Töne des Liedes, **Blasen/Ziehen**, **Bending** und die Kanäle **1–10**,
dazu **anderer Ton …** (z. B. `-3'`, `(4 5)`) und **entfernen**. Der Tab kommt als `[-4]` in den Text, hinter einen
Akkord an derselben Stelle (`[C][-4]`). Antippen geht, wenn Harp-Tabs eingeblendet sind.

**Noten** (Notenabschnitt im Lied) lassen sich im selben Modus ändern – wie bei „Noten prüfen“ nach dem
Bild-Import: Note antippen, dann **▲ ▼** (höher/tiefer), **♯ ♭ ♮**, Länge (**1 ½ ¼ ⅛ 1/16**), **•** Punkt,
**Pause** (Note ↔ Pause), **Akkord darüber** (Akkorde des Liedes, anderer, entfernen), **+ Note** (gleiche Note danach), **|** (Taktstrich danach), **löschen**; **◀ ▶**
wählt die vorige/nächste Note. Auch **Taktstriche** lassen sich antippen (knapp daneben reicht): **löschen**,
Art ändern (einfach, doppelt, Schluss), eine **Wiederholung** eintragen (**|: Wdh. Anfang**, **:| Wdh. Ende**,
**:|: Ende + Anfang**) samt **1. / 2. Klammer** (erster und zweiter Durchgang) oder **+ Note** dahinter. Am PC gehen auch die Tasten (↑ ↓ ← →, 1 2 4 8 6, ., #, B, N, P, +, |, Entf).
Die Änderung steht sofort im ABC-Text des Liedes. Logik: `src/core/abc-edit.js`, Oberfläche `src/ui/abc-tap.js`.

## Liedinfo: Capo, Takt, Tempo, Dauer, Nummer, Jahr, Ablauf, Link, Urheberrecht

Über dem Editor gibt es das Feld **Liedinfo** (einklappbar) mit Titel, Interpret, Tonart,
Capo, Takt, Tempo und Dauer. Es schreibt die üblichen ChordPro-Angaben in den Kopf des Liedes
(`{capo: 2}`, `{time: 3/4}`, `{tempo: 96}`, `{duration: 3:20}`) und zeigt umgekehrt an, was im Text steht.
Die **Dauer** bestimmt, wie schnell der Spielmodus scrollt (ohne Angabe: 3 Minuten).
Capo und Takt erscheinen im Liedkopf (auch im Druck) und als Kennzeichen über der Vorschau;
beim Import aus Ultimate Guitar werden „Capo“, „Time“ und „Tempo“ erkannt.

Seltener Gebrauchtes steckt unten in der Liedinfo unter **Erweitert** (eingeklappt; daneben steht, was gesetzt ist):
**Nr.**, **Spalten**, **Jahr**, **Ablauf**, **Link zum Anhören** und **Urheberrecht**. Eigene Angaben stehen nach ChordPro-Art als
`{meta: name wert}` im Lied – andere Programme lesen sie mit:

- **Nr.** (`{meta: number 34}`): Liednummer wie im gedruckten Liederbuch – vor dem Titel, in der Liste, im
  Inhaltsverzeichnis; die Liste lässt sich danach sortieren, die Suche findet „34“. Im Druckdialog vergibt
  **Nummerieren** den ausgewählten Liedern in der gewählten Reihenfolge die Nummern 1, 2, 3 …
- **Ablauf** (`{meta: order S1 R S2 R B R}`): die Abschnitte stehen nur einmal im Text, Vorschau und
  Spielmodus zeigen sie in dieser Reihenfolge (Wiederholungen ausgeschrieben). Kürzel: **S1, S2 …**
  (auch V1) = Strophen, **R** (auch C, Refrain) = Refrain, **B** = Bridge, sonst der Name eines Abschnitts
  ohne Leerzeichen (z. B. *Intro*, *Solo*). Im Druck bleibt das Lied, wie es geschrieben ist; der Ablauf
  steht im Liedkopf.
- **Link zum Anhören** (`{meta: link https://…}`, z. B. YouTube): im Lied erscheint **▶ Anhören**, im Druck
  ein kleiner **QR-Code** oben rechts, den man mit der Handy-Kamera scannt.
- **Urheberrecht** (`{copyright: …}`, ChordPro-Standard): steht klein unter dem Lied – in Vorschau, Spielmodus
  und Druck; fehlt das „©“, wird es ergänzt.
- **Jahr** (`{year: 1972}`, ChordPro-Standard): Erscheinungsjahr – steht im Liedkopf hinter dem Interpreten
  („John Denver (1971)“), ohne Interpret in der Infozeile; in Vorschau, Spielmodus und Druck. Die Liste lässt sich
  danach sortieren (älteste zuerst, nach Jahrzehnten gegliedert). Auch „um 1880“ oder „1965/1990“ geht – sortiert
  wird nach der ersten Jahreszahl.

**Spalten pro Lied:** Unter *Spalten* lässt sich je Lied **einspaltig** oder **zweispaltig**
wählen (ChordPro `{columns: 1}` bzw. `{columns: 2}`). Das geht im Druck vor der allgemeinen
Einstellung *Einstellungen → Druck → Spalten*, auch auf den Folgeseiten eines langen Liedes;
„wie Einstellung“ entfernt die Angabe wieder. Dasselbe geht direkt in der **Druck-Vorschau**: Rechtsklick
bzw. lang drücken auf eine Seite des Liedes → *Spalten → wie eingestellt / einspaltig / zweispaltig* – die Vorschau
setzt sofort neu. Deckblatt und Inhaltsverzeichnis bleiben einspaltig.
Bei zweispaltigen Liedern steht der Liedkopf (Titel, Interpret, Infozeile, Griffbilder) über
beiden Spalten – beide Spalten beginnen erst darunter.

## Erinnerung an die Sicherung

Wer ohne Cloud-Abgleich arbeitet, hat seine Lieder nur in diesem Browser. Die App erinnert deshalb ab und zu
(frühestens alle zwei Wochen) mit **Jetzt sichern**: wenn mindestens drei eigene Lieder da sind, seit 30 Tagen
keine Sicherung gemacht wurde und sich seitdem etwas geändert hat (bzw. noch nie gesichert wurde und das
älteste Lied eine Woche alt ist). Mit Google Drive, Dropbox oder WebDAV kommt keine Erinnerung.

## Tags, Notizen, Papierkorb

- **Tags** (Liedinfo → Tags, mit Komma trennen) werden als ChordPro-Standard `{tag: Advent}`
  gespeichert. Über der Liederliste erscheinen sie als Filter in einer Zeile (seitwärts wischen bzw.
  Mausrad); rechts an jedem Lied stehen seine Tags (je nach Breite bis zu drei, sonst „+2“).
  Die Suche findet sie auch.
- **Notiz** (Liedinfo → Notiz): privater Hinweis zum Lied, sichtbar in Vorschau und Spielmodus,
  nicht im Druck; wird mit gesichert und synchronisiert.
- **Papierkorb** (Menü): gelöschte Lieder wiederherstellen oder endgültig löschen.
- **Frühere Fassungen** (Rechtsklick auf ein Lied oder im Papierkorb): Lieder zurückholen, die der Abgleich durch die
  Fassung eines anderen Geräts ersetzt hat – bis zu 20 je Lied, nur auf diesem Gerät.
- **Lieder aus Google Drive zurückholen:** in Drive Rechtsklick auf die Liederbuch-Datei → Versionen verwalten, eine
  ältere Version herunterladen und in der App mit *Datei öffnen …* wählen. Die App zeigt, was darin anders ist, und holt
  die ausgewählten Lieder zurück. Die Datei nicht selbst wieder in Drive hochladen – der Abgleich würde sie überschreiben.

## Einstellungen

Die Einstellungen sind nach Fragen gegliedert; links springt man zu einem Bereich, jeder Bereich
lässt sich einklappen:

| Bereich | Inhalt |
|---|---|
| **Anzeigen** | was im Lied zu sehen ist: Gitarren-Akkorde, Griffbilder, Mundharmonika-Tabs (eine oder zwei Zeilen), Gitarren-Tabs, Abschnittsnamen, Interpret |
| **Liedtext** | Schrift, Größe, Zeilenabstand, wie der Refrain hervorgehoben wird |
| **Akkorde & Harp-Tabs** | Schrift und Größe, Farbe der Akkorde, fett, Farbe der Harp-Tabs |
| **Titel & Interpret** | Ausrichtung, Titel und Interpret gestalten |
| **Druck** | Papier, Spalten, Seitenrand, Seitenzahlen |
| **App** | Sprache (Automatisch, Deutsch, English), Expertenmodus, Mundharmonika, dauerhaft speichern, Version |

Optionen, die gerade nicht wirken, sind ausgegraut – z. B. „Griffbilder“, wenn die Gitarren-Akkorde
aus sind. **Gitarren-Akkorde aus** zeigt nur Text (und ggf. Mundharmonika-Tabs): Akkorde,
reine Akkordzeilen wie `| C | G |`, Akkordraster und Griffbilder verschwinden – in Vorschau,
Spielmodus und Druck. Auch per Rechtsklick auf die Vorschau → *Anzeigen*.

## Titel & Interpret gestalten

Unter **Einstellungen → Titel & Interpret**:

- **Ausrichtung** des Liedkopfs: links oder mittig (Titel, Interpret, Infozeile und Griffbilder)
- **Titel:** Schriftart (oder „wie Liedtext“), Größe, fett, Großbuchstaben, Farbe
- **Interpret:** (anzeigen unter *Anzeigen*) **neben dem Titel** („Titel – Interpret“ in einer Zeile) oder
  darunter, Größe, kursiv, Farbe – Größe/kursiv/Farbe gelten auch für den Untertitel

Das Muster im Dialog zeigt jede Änderung sofort. Die Einstellungen gelten für Vorschau,
Spielmodus und Druck; die Standardwerte entsprechen dem bisherigen Aussehen.

## Druck: Optionen und Schnellwahl

Im Druckdialog bzw. in der Druckvorschau unter **Optionen …** stehen alle Einstellungen für den
Druck: Deckblatt, Inhaltsverzeichnis, gespeicherte Transposition, Papier, Spalten, Rand,
**Seitenzahlen**, **Schwarz-weiß** (Akkorde, Überschriften und Tabs in Schwarz statt farbig – spart Farbe) sowie **Schriftart und -größe für Text und Akkorde**. Die Schrift gilt nur für
den Druck – am Bildschirm bleibt alles, wie es unter Einstellungen steht; **Wie Einstellungen**
stellt sie zurück. Papier, Spalten, Rand und Seitenzahlen sind dieselben wie unter
*Einstellungen → Druck*.

**Schnellwahl:** Jede Option hat ein 📌. Angeheftete Optionen stehen direkt in der Leiste neben
**Optionen …** (am Handy in einer Zeile darunter) – zum Beispiel Papier, Seitenzahlen oder die
Schriftgröße. Eine Änderung dort setzt die Seiten sofort neu (Seitenzahl oben), die Vorschau bleibt
an derselben Stelle. Voreingestellt angeheftet: Seitenzahlen, Textgröße, Akkordgröße. Praktisch, um
ein Liederbuch kleiner zu setzen, bis jedes Lied auf eine Seite passt.

Beim Drucken eines einzelnen Liedes oder einer Setliste gelten eigene Vorgaben (z. B. ohne
Deckblatt); ändert man sie per Schnellwahl, gilt das nur für diese Vorschau.

Ohne **Seitenzahlen** bleibt der Seitenumbruch gleich, das Inhaltsverzeichnis nennt die Seiten
weiterhin.

## Druck: Lieder auswählen

Im Druckdialog filtert das Suchfeld nach **Titel, Interpret oder Tag**; beim Tippen werden passende
**Tags vorgeschlagen**. Steht genau ein Tag im Feld (z. B. „Lagerfeuer“), erscheinen nur Lieder mit
diesem Tag. **Nur diese** wählt genau die gefilterten Lieder aus und alle anderen ab –
so druckt man schnell ein Liederbuch für einen Anlass. **Alle** nimmt die gefilterten zur Auswahl dazu,
**Keine** wählt alles ab.

## Druck: Doppelseiten und Reihenfolge

**Doppelseiten** (Option im Druckdialog, auch als 📌-Schnellwahl): Gedruckt wird wie ein Buch – Seite 1
liegt rechts, gerade Seiten links. Lieder über mehrere Seiten sollen **links beginnen**, damit man
sie aufgeschlagen ganz vor sich hat. Die Vorschau zeigt die Seiten dann nebeneinander wie aufgeschlagen.

- **Leerseiten einfügen** (an, Standard): Würde ein mehrseitiges Lied rechts beginnen, kommt davor
  eine leere Seite (ohne Seitenzahl).
- Aus: Solche Lieder werden in der Vorschau **orange markiert** („beginnt rechts“) – Reihenfolge selbst
  anpassen.
- **Automatisch anordnen** (Knopf in der Leiste, sobald es etwas bringt): ordnet von A–Z ausgehend so,
  dass mehrseitige Lieder links beginnen – mit möglichst kleinen Umstellungen statt Leerseiten. Würde ein
  mehrseitiges Lied rechts beginnen, rückt das nächste einseitige Lied davor oder das einseitige direkt
  davor dahinter (der kürzere Sprung gewinnt). Eine Leerseite bleibt nur, wenn kein einseitiges Lied mehr
  übrig ist. Die Meldung danach hat **Rückgängig**.

**Reihenfolge:** Im Druckdialog mit ↑ ↓ an jedem Lied, oder in der Vorschau per Rechtsklick bzw.
lang drücken auf ein Lied → *Lied nach vorn / nach hinten*. Die Seiten werden sofort neu gesetzt;
**Seitenzahlen und Inhaltsverzeichnis passen sich an**. Die Reihenfolge wird auf dem Gerät gemerkt
(neue Lieder kommen ans Ende); **A–Z** im Druckdialog sortiert wieder alphabetisch. Beim Drucken einer
Setliste gilt deren Reihenfolge; Umstellen in der Vorschau gilt dann nur für diesen Ausdruck.

## Zoom, Metronom, Lied teilen

- **Zoom:** unten rechts in der Vorschau − / 100 % / + (nur Bildschirm, nicht der Druck).
- **Metronom:** Klick auf Takt/Tempo über der Vorschau, im Spielmodus das Metronom-Symbol oder
  Taste **M** – im Tempo des Liedes (`{tempo:}`, sonst 100 bpm), Betonung auf der Eins nach
  Taktart (6/8 und 12/8 in Gruppen zu drei Achteln).
- **Lied teilen** (Menü): in der aktuellen Transposition als ChordPro-Datei, über das
  Teilen-Menü des Handys (WhatsApp, Mail …), als Text „Akkorde über dem Text“ oder als PDF.

## Was kann ich spielen?

Über der Liederliste: **🎸 Was kann ich spielen?** – Griffe eingeben, die du kannst
(z. B. `G C D Em Am`). Die Liste zeigt nur noch Lieder, die ausschließlich aus diesen Griffen
bestehen (mit der gespeicherten Transposition; Slash-Bass zählt nicht). Mit **„auch mit Capo“**
kommen Lieder dazu, die mit Kapodaster passen – der Bund steht dann in der Liste.
Über der Liste steht dann **„Gefiltert: 12 von 40 Liedern – aufheben“**; *aufheben* zeigt wieder alle
(die Griffe bleiben gemerkt). Das Eingabefeld lässt sich **einklappen** (Pfeil am Knopf oder Enter) – der Filter
bleibt dabei aktiv, der Knopf zeigt dann kurz deine Griffe („🎸 G C D Em“). Der Spielmodus blättert in dieser gefilterten Liste.

## Griffbilder und Capo-Hilfe

Im Liedkopf erscheinen **Griffbilder** aller vorkommenden Akkorde – in der gespielten, also
transponierten Form (abschaltbar unter Einstellungen → Anzeigen). Bekannte offene Griffe kommen
aus einer Tabelle, alle anderen werden aus den verschiebbaren E- und A-Barré-Formen berechnet;
ein Test prüft jeden Griff (12 Grundtöne × 17 Akkordtypen) gegen die Akkordtöne.
Slash-Akkorde (G/B) zeigen den Grundgriff.

Unter *Einstellungen → Anzeigen → Griffbilder* (oder Rechtsklick bzw. lang drücken auf ein Griffbild):

- **Instrument: Gitarre oder Ukulele** (GCEA, alle vier Saiten klingen; gesucht wird der Griff mit allen
  Tönen, tiefen Bünden und kleiner Spannweite – ein Test prüft jeden Griff).
- **Für Linkshänder**: Griffbilder gespiegelt, die tiefe Saite steht rechts.
- **Nur neue Griffe zeigen**: kein Griffbild für Akkorde, die du kannst. Rechtsklick bzw. lang drücken auf ein
  Griffbild → *„G: kann ich“* nimmt den Griff zu deinen Griffen („Was kann ich spielen?“) und blendet ihn aus;
  dort lässt sich die Liste auch bearbeiten. Im Druck stehen immer alle Griffbilder.

**Capo-Hilfe** (Liedinfo → *Hilfe* neben „Capo“): schlägt Capo-Lagen vor, in denen möglichst viele Akkorde
ohne Barré greifbar sind – z. B. ein Lied in B-Dur mit Capo 3 und G-Griffen. Ein Klick setzt
Capo und Transposition so, dass der Klang gleich bleibt.

## Mundharmonika- und Gitarren-Tabs

Mundharmonika-Töne stehen wie Akkorde in eckigen Klammern über der Silbe, mit einem `*` davor – so sind sie
nach ChordPro-Standard eine *Anmerkung* und kein Akkord, und andere ChordPro-Programme zeigen sie einfach über
dem Text. Die ältere Schreibweise ohne Stern (`[-4]`, `{harp: C}`) versteht die App weiter und stellt
gespeicherte Lieder beim Start darauf um (`src/storage/upgrade.js`). In der App erscheinen sie in einer
eigenen Farbe – Standard Blau, das sich auch bei Rot-Grün-Schwäche gut von roten Akkorden abhebt
(einstellbar unter *Einstellungen → Akkorde & Harp-Tabs*). Angezeigt werden sie, sobald der Schalter
**Mundharmonika** an ist (*Einstellungen → App* oder „So geht's los“ → *Mit Mundharmonika starten*):

    I [C][*4]come from [*5]Ala[*6]bama with my [G][*-5]banjo
    [*4] [*-4] [*5] [*6] [*6] [*-6] [*6] [*5]

`4` blasen, `-4` ziehen (`+4` geht auch), `-3'` `-3''` oder `-3b` Bending, `6o` Overblow,
`[*7 8]` (auch `[*(7 8)]`, `[*7,8]`, `[*7+8]`) mehrere Löcher gleichzeitig – angezeigt als **(7 8)**;
Kanäle 1–16. Sie werden nie transponiert und zählen
nicht als Akkorde (keine Griffbilder). Beim **Einfügen** wird eine Zeile wie `4  -4  5` über dem
Text automatisch erkannt – auch zusammen mit einer Akkordzeile darüber oder darunter:

          C                         G
          6        6      6     5   -4
    Oh my darling, oh my darling, oh my darling Clementine

Auch die Schreibweise von **harptabs.com** wird verstanden: `-6-6` (Töne ohne Leerzeichen),
`7,8`, `4+5` oder `(7 8)` (zwei Löcher zugleich) und `-3"` (ganzer Ton gebogen -> `[*-3'']`).
Dort stehen die Zahlen oft eine Spalte neben dem Silbenanfang – sie rücken auf den Wortanfang;
bei Wörtern mit Bindestrich („Gas-o-line“) auf den Silbenanfang. Ein „Intro:“ oder „Solo:“ endet
an der Leerzeile, wenn danach Liedtext kommt; „Key: C Major (… Harp)“ wird ein Hinweis. Das
Lesezeichen „Ins Liederbuch“ übernimmt auf harptabs.com auch Titel und Interpret.

**Akkord- und Harp-Fassung zusammenführen** (2.12): Oft gibt es ein Lied einmal mit Gitarren-Akkorden (Ultimate
Guitar) und einmal mit Harp-Tabs (harptabs.com). Im Einfügen-Dialog **＋ Fassung mit Harp-Tabs dazu …** öffnet ein
zweites Feld: oben die eine, unten die andere Fassung einfügen – die App erkennt, welche die Akkorde und welche die
Tabs hat, und macht ein Lied daraus, Akkorde und Tabs über denselben Silben. Grundlage für Text und Abschnitte ist
die Fassung mit mehr Zeilen; die Zeilen der anderen werden nach ähnlichem Text zugeordnet.
**Hat eine Fassung mehr Strophen** (oder steht eine Strophe nur als Text da), kommen Akkorde bzw. Tabs dort nach
dem Schema einer passenden Strophe dazu: gleiche Abschnittsart (Strophe/Refrain), gleiche Zeile, gleiche Silbe
(Silben grob nach Vokalen geschätzt – bitte im Editor prüfen). Verrutschte Spalten aus dem kopierten Text werden
dabei gerichtet: Akkorde rasten auf den Anfang ihrer Silbe ein (über einem Leerzeichen: nächstes Wort), Harp-Tabs
bekommen der Reihe nach je eine eigene Silbe. Tipp: Mit *Harp-Tabs in eigener Zeile* bleiben die Wörter zusammen. Ein Intro nur mit Tabs kommt an seiner Stelle mit,
Capo, Tonart und `{meta: harp …}` aus beiden. Nur mit Mundharmonika sichtbar; Logik: `src/formats/merge-versions.js`.

**Eine oder zwei Zeilen:** Unter *Einstellungen → Anzeigen → Akkorde und Harp-Tabs* (oder per
Rechtsklick auf die Vorschau → *Anzeigen → Harp-Tabs in eigener Zeile*) wählst du, ob Akkord und
Ton nebeneinander stehen oder untereinander – Akkorde oben, Tabs direkt über dem Text. Das gilt
für Vorschau, Spielmodus und Druck, und **Lied teilen → als Text** schreibt die Tabs dann ebenfalls
in eine eigene Zeile (die sich wieder einfügen lässt).

Auch **Zeilen ohne Text**, z. B. ein Intro für Gitarre und Mundharmonika, stehen dann in zwei Reihen –
was an derselben Stelle steht, untereinander:

    {start_of_part: Intro}
    [G][*4] [*-4] [*5] [C][*-5] | [G][*6]   →   G      C    G
    {end_of_part}                               4 -4 5 -5 | 6

Beim Einfügen wird aus einer Akkord- und einer Harp-Zeile ohne Text darunter wieder eine solche Zeile.

**Harp-Hilfe – andere Mundharmonika:** Hat ein Lied Tabs, steht über der Vorschau „Harp C“ – die Harp,
auf der die Tabs gerade passen (auch im Feld *Harp* der Liedinfo und per Rechtsklick auf die Vorschau).
Für welche Harp die Tabs geschrieben sind, sagt `{meta: harp C}` im Lied (ältere Form `{harp: C}` geht auch); fehlt die Angabe, schätzt die App sie
aus Tonart und Tabs (meist 2. Lage, z. B. G-Lied auf der C-Harp) – im Dialog lässt sie sich korrigieren.
Unter *Meine Harps* kreuzt du an, welche du hast. Für die gewählte Harp gibt es zwei Wege:

- **Gleiche Tabs:** Das ganze Lied wird transponiert (z. B. G → A für eine D- statt C-Harp). Keine Bendings
  dazu; die Capo-Hilfe macht die Gitarrengriffe danach wieder einfach.
- **Gleiche Tonart:** Die Tabs werden für deine Harp umgeschrieben – nur in der Ansicht (Vorschau und
  Spielmodus, auf diesem Gerät). Der Dialog sagt vorher, wie viele Bendings oder Overblows nötig sind; Töne,
  die es auf der Harp nicht gibt, stehen als „?“. Liegt die Melodie zu hoch oder tief, wandert sie um ganze
  Oktaven. *In den Liedtext übernehmen* schreibt die umgeschriebenen Tabs fest in den Text.

Wird das Lied transponiert, wandert die passende Harp mit („Harp D“ statt „Harp C“). Nur für die normale
10-Kanal-Harp (Richter-Stimmung).

Gitarren-Tabs stehen wie bisher in `{start_of_tab}` … `{end_of_tab}`. **Akkorde über dem Tab:** Eine Zeile, die nur
aus Akkorden besteht (auch `[G]`, Taktstriche `|` oder „x2“ dürfen dabei sein), gilt als Akkordzeile:

    {start_of_tab: Intro}
    G       C       D
    e|---3---0-------2---|
    B|---0---1-------3---|
    {end_of_tab}

Die Akkorde stehen in ihrer Spalte in Akkordfarbe, werden mit transponiert (längere Namen wie „G#“ schieben nur
so weit wie nötig), bekommen Griffbilder und verschwinden bei „Gitarren-Akkorde aus“ – der Tab selbst bleibt
unverändert. Das gilt auch im Grid (`{start_of_grid}`). Beim Einfügen aus Ultimate Guitar & Co. kommt eine
Akkordzeile direkt über einem Tab mit in den Tab-Abschnitt.

Beide lassen sich getrennt ausblenden – unter **Einstellungen → Anzeigen**, per
Rechtsklick auf die Vorschau → *Anzeigen* oder im Spielmodus mit **Harp** / **Tab** (H / T).
Das gilt auch für den Druck. Ein Abschnitt, der nur aus Mundharmonika-Tönen besteht (z. B. ein
Solo), verschwindet dann ganz.

## Noten (Melodie)

Die Melodie eines Liedes kann als Noten im Lied stehen – in **ABC-Notation**, einer einfachen
Textschreibweise für Noten, im Standard-Abschnitt von ChordPro. Das Lied bleibt eine normale
`.cho`-Datei (Cloud, WebDAV, Sicherung, Abo funktionieren unverändert):

    {start_of_abc: label="Melodie"}
    L:1/4
    "C"C D E F | "G"G2 G2 | "F"A A A A | "C"G4 |
    w: Al-le mei-ne Ent-chen schwim-men auf dem See,
    {end_of_abc}

- **Tonhöhen:** `C D E F G A B` (ab dem c′), `c d e … b` eine Oktave höher, `c'` noch höher, `C,` tiefer;
  `^F` Kreuz, `_B` b, `=F` Auflösung.
- **Längen:** `A2` doppelt, `A4` vierfach, `A/2` halb, `A3/2` punktiert; `z` ist eine Pause.
- **Takte:** `|`, Schluss `|]`, Wiederholung `|:` … `:|`.
- **Akkorde** in Anführungszeichen vor der Note (`"G"G2`), **Liedtext** in einer `w:`-Zeile unter der
  Notenzeile (`-` trennt Silben).
- Kopfzeilen `M:` (Takt), `L:` (Grundlänge) und `K:` (Tonart) darf man weglassen: Fehlt `K:`, nimmt die
  App Takt und Tonart aus der Liedinfo, sonst C-Dur.

Der Knopf **Noten** über dem Editor (am Handy ♪, Alt+N) öffnet **Noten einfügen**: Dort holst du fertige
Noten, statt sie abzuschreiben – eine **MusicXML**-Datei (`.musicxml`, `.xml` oder gepackt `.mxl`, aus
MuseScore, Sibelius, Finale, einer Notenscan-App oder z. B. von musescore.com) wählen oder hineinziehen,
oder **ABC**-Noten aus dem Internet (z. B. abcnotation.com) einfügen. Übernommen wird die Melodie mit
Akkordsymbolen und dem Liedtext der ersten Strophe; hat eine Partitur mehrere Spuren oder ein ABC-Text
mehrere Stücke, wählst du aus. Eine Vorschau zeigt das Ergebnis; fehlen im Lied Titel, Tonart, Takt oder
Tempo, werden sie auf Wunsch aus den Noten übernommen. Fügst du ein ganzes Notenstück direkt in den
Editor ein, öffnet sich der Dialog von selbst. **Leeres Gerüst** fügt wie bisher ein Gerüst mit Takt und
Tonart des Liedes zum Selberschreiben ein. Die Übersicht **?** erklärt die Schreibweise. Die Vorschau zeichnet die Noten beim Tippen; versteht sie
eine Stelle nicht, bleiben die Noten stehen und darunter erscheint ein kleiner Hinweis.

Die Noten stehen in **Vorschau, Spielmodus und Druck**, passen sich der Breite an (auch zweispaltig und
am Handy) und werden mit **transponiert** – die Akkorde darüber heißen genau wie im Liedtext (♯/♭ nach
deiner Wahl; die Vorzeichen der Tonart wählt das Notenprogramm selbst). „Gitarren-Akkorde“ aus blendet
auch die Akkorde über den Noten aus. Im Druck wird nie mitten durch eine Notenzeile umbrochen.

**▶ am Abschnittsnamen** spielt die Melodie auf dem Klavier und markiert die aktuelle Note – im Tempo
der Liedinfo (sonst 100). Sie hält an, wenn du ein anderes Lied öffnest oder den Spielmodus verlässt.
Der Klang liegt in der App (Klavier-Samples aus dem FluidR3-Soundfont, CC BY 3.0, siehe
`public/soundfont/LIESMICH.md`; ca. 1,2 MB, erst beim ersten ▶ geladen) und klingt danach
auch offline.

**Harp** am Abschnittsnamen wandelt die Melodie in **Mundharmonika-Tabs** um (diatonische Harp mit
10 Kanälen, Richter-Stimmung). Ein kleiner Dialog schlägt die passende Harp vor – für jede Tonart steht
dabei, ob alles ohne Bending geht oder wie viele Bendings, Overblows oder fehlende Töne nötig wären – und
zeigt das Ergebnis. „Einfügen“ schreibt es als eigenen Abschnitt hinter die Noten, z. B.

    {start_of_part: Melodie (C-Harp)}
    [*4]Al[*-4]le [*5]mei[*-5]ne [*6]Ent[*6]chen [*-6]schwim[*-6]men [*-6]auf [*-6]dem [*6]See,
    {end_of_part}

Die Tabs stehen über den Silben der ersten `w:`-Zeile; ohne Liedtext wird es eine reine Tab-Zeile je
Notenzeile. Liegt die Melodie zu hoch oder zu tief für die Harp, wird sie um Oktaven verschoben (steht im
Dialog). Töne, die es auf der gewählten Harp nicht gibt, erscheinen als „?“. Ist das Lied gerade
transponiert, gilt die Empfehlung für die neue Tonart. Rückgängig geht wie gewohnt im Editor.
Mit **Akkorde mitnehmen** (nur da, wenn über den Noten Akkorde stehen) kommen die Akkorde mit – über
dem Tab des Tons, über dem sie in den Noten stehen: `[C][*4]Al[*-4]le … [G][*6]Ent…`. Sie werden wie alle
Akkorde transponiert, die Tabs nicht.

Ausblenden: **Einstellungen → Anzeigen → Noten**, per Rechtsklick auf die Vorschau → *Anzeigen* oder im
Spielmodus mit **♪**. Unter **Einstellungen → Noten** stellst du außerdem die Größe der Noten ein, ob der
Liedtext darunter und die Akkorde darüber stehen und welches Tempo ▶ nimmt, wenn die Liedinfo keins nennt –
das Muster im Dialog zeigt dazu eine kurze Melodie. Das Notenprogramm ([abcjs](https://www.abcjs.net), MIT-Lizenz) wird nur geladen,
wenn ein Lied Noten hat; nach dem ersten Besuch liegt es für offline bereit.

## Wiederholungen

Eine Klammer rechts zeigt, **worauf** sich die Anzahl bezieht – sie umfasst genau den
wiederholten Teil:

| Schreibweise | Klammer um |
|---|---|
| `[C]Oh my darling (2×)` – „2×“, „x2“, „(2x)“, „2 mal“ am Zeilenende | diese eine Zeile |
| `{start_of_repeat: 2×}` … `{end_of_repeat}` | die Zeilen dazwischen |
| `{start_of_chorus: Refrain 2×}` (bei jedem Abschnitt) | den ganzen Abschnitt |
| `{chorus: 3×}` | den wiederholten Refrain (im Druck nur „→ Refrain 3×“) |

Im Editor setzt der Knopf **2×** die Angabe passend: an die Zeile mit dem Cursor, um mehrere
markierte Zeilen, oder – auf der Abschnittszeile – an den ganzen Abschnitt. Nochmal klicken
zählt hoch. Beim Import aus Ultimate Guitar werden „[Chorus x2]“ und „x2“ am Zeilenende erkannt.

## Mit anderen teilen – welcher Weg?

**⋯ → Mit anderen teilen …** (auch unter *Liederbücher* beim geöffneten Buch, Karte *Mit anderen teilen*) fragt zuerst, was die anderen können sollen:

- **Mitbearbeiten – gemeinsames Liederbuch:** Alle ändern mit, jeder braucht ein Google-Konto. Liegt das Buch
  schon in Google Drive, geht es direkt zu *Mitglieder* (E-Mail eingeben, einladen). Sonst bietet die App an,
  das Buch auf Google Drive umzustellen oder ein neues gemeinsames Liederbuch anzulegen und die Lieder zu
  übernehmen. Bei WebDAV: den Ordner auf dem Server teilen (siehe unten).
- **Nur lesen – Abo:** führt zu *Veröffentlichen …* (siehe nächster Abschnitt); die anderen brauchen kein Konto.
- Außerdem: **ein einzelnes Lied schicken** (Datei, Text, PDF) oder **gemeinsam singen** (Live-Modus).

## Liederbücher abonnieren (private Gruppen)

Eine Person pflegt ein Liederbuch, die anderen **abonnieren** es: Sie sehen es als eigenes
Liederbuch, **nur zum Lesen**, und bekommen Änderungen automatisch (beim Öffnen und alle
30 Minuten). Gedacht für einen **privaten Kreis** – Band, Familie, Freunde.

**Veröffentlichen** (⋯ → *Mit anderen teilen …* → *Nur lesen – Abo*, oder – ist schon ein Abo veröffentlicht – Cloud → *Abo* → *Neu veröffentlichen …*):
alle Lieder, Lieder mit einem Tag oder eine Setliste. Die App legt die Abo-Datei in euren
**Sync-Ordner** (WebDAV, Unterordner `Abo/`; nur, wenn die App gerade darüber abgleicht) – Abonnenten
melden sich dort mit ihrem eigenen Benutzer an –
oder bietet sie zum **Herunterladen** an (dann selbst in einen geschützten Ordner legen; der
vorgeschlagene Name enthält einen Zufallsteil). Danach gibt es einen **Einladungslink** zum
Weitergeben. Erneut veröffentlichen ersetzt die Datei, der Link bleibt gleich. Transposition und
♯/♭-Schreibweise gehen mit (Abonnenten können selbst umstellen, bis du sie änderst), Notizen nicht. Mit **„Automatisch aktualisieren“** veröffentlicht die App Änderungen
an diesen Liedern (auch solche, die über den Sync-Ordner von anderen Geräten kommen) etwa 20 Sekunden
später von selbst – solange sie auf deinem Gerät geöffnet ist.

**Abonnieren:** Einladungslink öffnen – oder *Liederbücher* → *Hinzufügen …* → *Abo hinzufügen …* und den Link einfügen.
Verlangt der Ordner eine Anmeldung, fragt die App nach Benutzername und Passwort (bleiben auf
diesem Gerät). Im Abo kann man transponieren, eigene Notizen schreiben, spielen und drucken;
**Rechtsklick → In „Mein Liederbuch“ kopieren** macht aus einem Lied eine eigene, bearbeitbare
Fassung. Die Leiste über der Liste zeigt den Stand, führt zurück zu **„Mein Liederbuch“**, aktualisiert auf
Knopfdruck und beendet das Abo. Zwischen den Liederbüchern wechselt man auch oben über den Namen.
Unter **Liederbücher** (oben links in der Liederbuch-Auswahl → *Liederbücher verwalten …*) steht bei
jedem Abo die Adresse (zum Kopieren), der Stand und „Abo beenden“.

**Urheberrecht:** Liedtexte und Melodien (auch Harp-Tabs) sind meist geschützt (bis 70 Jahre nach
dem Tod der Urheber). Weitergeben an einen privaten Kreis ist erlaubt, öffentlich bereitstellen
nicht. Die Abo-Datei ist **nicht verschlüsselt** – geschützt ist sie nur durch den Ort: Sie gehört
in einen Ordner mit Anmeldung, nicht unter eine offene Adresse (z. B. GitHub Pages). Frei öffentlich
geteilt werden dürfen nur gemeinfreie Lieder (z. B. Volkslieder), eigene Lieder und Lieder unter
freier Lizenz. (Keine Rechtsberatung.)

Die Datei ist lesbares JSON (`format: "liederbuch-abo"`, siehe `src/formats/abo.js`).

## Mehrere Liederbücher

Oben links in der Liederbuch-Auswahl **＋ Neues Liederbuch …** legt man beliebig viele eigene
Liederbücher an – jedes mit eigener Datenbank auf dem Gerät und **eigenem Speicherort**: nur auf diesem
Gerät, Google Drive, Dropbox oder WebDAV. Auch das **Konto** ist pro Buch frei: Das Band-Liederbuch
kann im Drive des Band-Kontos liegen, das private in der eigenen Dropbox. Bei der ersten Anmeldung
fragt Google bzw. Dropbox nach dem Konto (auch bei „Mein Liederbuch“); der Dialog *Liederbücher* zeigt, welches
Google-Konto das geöffnete Buch nutzt. Ein anderes Konto: *Trennen*, dann neu verbinden. Optional werden
die Lieder des geöffneten Buchs übernommen.

- Gewechselt wird oben links in der Kopfleiste; abgeglichen wird immer das **geöffnete** Buch (die
  anderen beim Öffnen).
- **Alle Liederbücher** (ab 2.14, ganz oben in der Auswahl, sobald es mindestens zwei Bücher gibt): zeigt die
  Lieder aller Bücher zusammen – nach Liederbuch gegliedert (Sortierung *Liederbuch*, die Gesamtansicht merkt
  sich ihre eigene Sortierung) oder wie gewohnt sortiert, dann mit dem Buchnamen am Lied. Die **Suche** läuft
  über alle Bücher. Die Ansicht ist nur zum Ansehen, Spielen, Drucken und Kopieren; **In „Band“ öffnen** (Leiste
  über der Liste oder Rechtsklick bzw. lang drücken) wechselt ins Buch des Liedes, dort lässt es sich bearbeiten.
  Transposition und Notiz gelten im Buch des Liedes. Keine Setlisten, kein Abgleich: Gezeigt wird der Stand,
  den jedes Buch auf diesem Gerät zuletzt hatte. Technik: `storage/all-books.js` (ein Speicher über alle
  Datenbanken, Lied-IDs mit dem Buch davor) und `ui/all-books.js`.
- **Rechtsklick** (am Handy: lang drücken) auf ein Buch in der Auswahl zeigt seine Optionen: Öffnen,
  Umbenennen, Entfernen bzw. Verlassen/Abo beenden, beim geöffneten Buch auch die Cloud-Einstellungen.
  Rechtsklick auf den Namen oben öffnet die Optionen des geöffneten Buchs.
- **Der Name gleicht mit ab:** Umbenennen auf einem Gerät gilt nach dem nächsten Abgleich auf allen (bei
  gemeinsamen Büchern für alle Mitglieder); bei Widerspruch gewinnt die neueste Umbenennung, ein selbst
  gewählter Name immer gegen den Standardnamen „Mein Liederbuch“. In Google Drive heißt die Datei mit
  („Liederbuch – DPSG Liederbuch.json“); das persönliche Buch erkennt die App an einer unsichtbaren Kennung,
  nicht am Dateinamen. Bei WebDAV steht der Name in `Liederbuch.json`, bei Dropbox in der Liederbuch-Datei.
  Alle Geräte brauchen dafür Version 2.3.10 oder neuer.
- **Google Drive / Dropbox:** Datei `Liederbuch – <Name>.json` (im Drive bzw. App-Ordner).
  **WebDAV:** eigener Ordner, vorbelegt neben dem Ordner des geöffneten Buchs.
- **Ein Dialog für alles (ab 2.6):** *Liederbücher verwalten …* (Auswahl oben) und der **Cloud**-Knopf öffnen
  denselben Dialog. Oben die Liste – jedes Buch mit Speicherort und Konto, beim geöffneten ein Statuspunkt
  wie am Cloud-Knopf, dazu **Öffnen** und **⋯** (Umbenennen, Abgleich & Teilen, Entfernen/Verlassen/Abo beenden).
  Offene Einladungen stehen darüber, je mit **Öffnen** und **Ablehnen**. **Hinzufügen …** bündelt *Neues
  Liederbuch*, *Einladung öffnen*, *Abo hinzufügen* und *Aus meinem Google Drive* (gefundene Bücher einzeln
  hinzufügen; **„Selbst in Google Drive suchen …“** öffnet die Google-Dateiauswahl mit eigener Ablage,
  Freigaben und geteilten Ablagen – z. B. für eine Datei, die die App nicht von selbst findet, weil sie
  hochgeladen oder verschoben wurde. Eigene Dateien werden eigene Liederbücher, fremde gemeinsame). Darunter das geöffnete Buch: **Abgleich** (Verbinden bzw. Jetzt abgleichen direkt im
  Status-Kasten) und **Mit anderen teilen** (Mitglieder, Stand des Abos).
- **Umbenennen** (auch „Mein Liederbuch“) ändert nur den Namen in der App, die Datei behält ihren
  Namen. **Entfernen** löscht das Buch auf diesem Gerät; was in der Cloud liegt, bleibt.
- **Umziehen** zu einem anderen Speicherort: unter **Abgleich** *Trennen …*, anderen Speicherort wählen,
  *Verbinden* – das Gerät hat alle Lieder und lädt sie dort hoch (liegen dort schon welche, wird
  zusammengeführt). Die alte Datei bleibt, wo sie war.
- **„Mein Liederbuch“ entfernen** (ab 2.6): Gibt es weitere Liederbücher, steht im ⋯ auch beim ersten Buch
  *Entfernen …*. Die Lieder auf diesem Gerät werden gelöscht, was in der Cloud liegt bleibt; die App fällt
  dann auf das nächste Buch zurück. *Hinzufügen … → „Mein Liederbuch“ wieder anlegen* holt es leer zurück
  (verbunden mit Google Drive findet es seine alte `Liederbuch.json` wieder). Ohne andere Bücher ist es immer da.
- „Mein Liederbuch“ behält seine Einstellungen (`Liederbuch.json`); geteilte Bücher (Einladung)
  laufen immer über Google Drive. Neue Bücher starten leer (ohne Beispiellied).

## Cloud-Sync und gemeinsame Liederbücher (Google Drive)

Jedes Liederbuch ist eine Datei in Google Drive; jedes Gerät hat zusätzlich eine vollständige
lokale Kopie (offline nutzbar). Pro Lied gewinnt die zuletzt geänderte Fassung, Löschungen
werden mit abgeglichen. Eigene Änderungen werden nach ~1,5 s hochgeladen, fremde alle ~15 s
und beim Zurückwechseln in die App geholt. Ein veralteter Stand überschreibt nie einen neueren:
Geschrieben wird nur, wenn die Datei noch die zuletzt gelesene Fassung ist, sonst wird erst
zusammengeführt.

Anmelden: **Cloud → Mit Google anmelden** – mehr ist auf keinem Gerät einzutragen (OAuth 2 im
Browser, ohne eigenen Server; auf iPhone/iPad per Weiterleitung). Google meldet nach etwa einer
Stunde ab. **Beim Öffnen der App und beim Zurückkehren in die App erneuert sie die Anmeldung von
selbst** (2.14.5): kurz zu Google und zurück, ohne Rückfrage, solange man im Browser bei Google
angemeldet ist und schon zugestimmt hat. Voraussetzung: Die Adresse der App ist beim OAuth-Client als
**Weiterleitungs-URI** eingetragen (docs/google-einrichtung.md, Schritt 3) und entweder in
`GOOGLE_REDIRECT_URIS` (`src/sync/config.js`) bestätigt oder auf dem Gerät einmal mit **Cloud →
Google-Einrichtung → Weiterleitung testen** ausprobiert. Kommt man von einem Versuch nicht zurück
(Google zeigt „redirect_uri_mismatch“), versucht die App es dort nicht wieder (2.14.6). Nicht mitten im Tippen, in einem Dialog oder im Spielmodus,
und höchstens alle 10 Minuten. Klappt es nicht (offline, bei Google abgemeldet), zeigt der Cloud-Knopf
wie bisher „Anmelden“ – ein Tipp genügt (bis dahin wird lokal weitergespeichert).

- **Mein Liederbuch** – `Liederbuch.json` im eigenen Drive, für alle eigenen Geräte.
- **Teilen per E-Mail-Einladung** – unter **Cloud → Mit anderen teilen → Mitglieder** E-Mail-Adresse eintragen und Rechte
  wählen: **nur lesen** (Abonnenten) oder **darf bearbeiten**. Google schickt eine Mail mit einem
  Link zur App (`#drive=<Datei-ID>`); wer ihn öffnet, meldet sich an, bestätigt die vorgewählte Datei
  in der Google-Auswahl und hat das Liederbuch. Leserechte setzt Google selbst durch; die App sperrt
  dann das Bearbeiten und holt nur ab. Rechte lassen sich jederzeit ändern oder entziehen.
- **Einladung ohne Link (Briefkasten, ab 2.5.5)** – zusätzlich zur Mail legt die App die Einladung auf den
  Vermittlungs-Servern des Live-Modus ab. Hat sich die eingeladene Person in ihrer App schon einmal mit
  diesem Google-Konto angemeldet, zeigt die App beim nächsten Start „… hat dich zum Liederbuch „Band“
  eingeladen“ – unter *Liederbücher* mit **Öffnen** (Datei einmal in der Google-Auswahl bestätigen) oder
  **Ablehnen**. Thema und Schlüssel kommen aus der E-Mail-Adresse (`sync/invite-box.js`): Der Server sieht
  weder Adresse noch Liederbuch; wer die Adresse kennt, könnte Name, Absender und Datei-ID lesen. Die
  öffentlichen Server heben Nachrichten nicht garantiert auf – dann bleibt der Link aus der Mail.
- **Weitere Liederbücher** (z. B. „Band“) – siehe „Mehrere Liederbücher“: Mit Speicherort Google Drive
  wird daraus `Liederbuch – Band.json`, eine eigene Datei, die sich ebenso teilen lässt.

Sicherheit: Die App ist öffentlich, die Lieder nicht. Zugriff auf ein Drive gibt es nur über
die Google-Anmeldung des jeweiligen Kontos, und die App bekommt nur die Berechtigung
`drive.file` (ausschließlich ihre eigenen bzw. ausdrücklich ausgewählten Dateien).

**Einrichtung** (einmalig, Google-Cloud-Projekt, OAuth-Client, API-Schlüssel):
[docs/google-einrichtung.md](docs/google-einrichtung.md). Die Werte kommen fest in
`src/sync/config.js` und gelten dann für alle.

### Dropbox

Jedes Liederbuch kann in Dropbox liegen: **Cloud → Abgleichen über „Dropbox“**, dann
**Verbinden**. Die Seite führt kurz zu Dropbox (dort anmelden und erlauben) und kommt zurück.
Danach bleibt die Verbindung bestehen – anders als bei Google ist kein erneutes Anmelden nötig.
Die Daten liegen als `Liederbuch.json` (weitere Bücher `Liederbuch – <Name>.json`) im App-Ordner
(*Dropbox → Apps → <Name der App>*); die App sieht nur diesen Ordner. Jedes Buch kann ein eigenes
Dropbox-Konto haben. Gemeinsame Liederbücher mit Einladung gibt es weiterhin über Google Drive.

Einmalig einrichten (kostenlos):

1. <https://www.dropbox.com/developers/apps> → **Create app** → *Scoped access* → **App folder** →
   Namen vergeben (muss bei Dropbox einmalig sein, z. B. „Liederbuch-Janosch“).
2. Reiter *Permissions*: **files.content.read** und **files.content.write** ankreuzen → *Submit*.
3. Reiter *Settings* → *OAuth 2 Redirect URIs*: genau die Adresse der App eintragen, z. B.
   `https://janschke0815.github.io/Liederbuch/` und `http://localhost:5173/` (die App zeigt die
   passende Adresse unter „Dropbox-Einrichtung“ an). *Allow public clients (PKCE)* muss erlaubt sein.
4. Den **App key** in `src/sync/config.js` (`DROPBOX_APP_KEY`) eintragen oder in der App unter
   **Cloud → Abgleich → Dropbox-Einrichtung**. Das *App secret* wird nicht gebraucht – nicht weitergeben.

Eine Dropbox-App im Entwicklungsstatus können auch andere (z. B. Bandmitglieder) mit ihrem eigenen
Dropbox-Konto nutzen; jeder hat dann seine eigene Datei im eigenen App-Ordner.

### WebDAV (Nextcloud, ownCloud, Synology …)

Statt Google Drive kann das persönliche Liederbuch auch auf einem eigenen WebDAV-Server liegen:
**Cloud → Abgleichen über „WebDAV / Nextcloud“**, dann Ordner-Adresse, Benutzername und Passwort
eintragen und **Verbinden**. Fehlt der Ordner, wird er angelegt.

Gespeichert wird wie beim Programm ChordPro selbst – **nur Textdateien, keine Datenbank-Datei**:

    Liederbuch/
      Lieder/
        Clementine - Percy Montrose.cho    ein Lied pro Datei, genau wie unter „Bearbeiten“
        Kein schöner Land.cho
      Setlisten/
        Lagerfeuer Samstag.txt             eine Zeile pro Lied (Dateiname)
      Liederbuch.json                      nur ein Hinweis ohne Daten (hält alte App-Versionen ab)

Einstellungen eines Liedes stehen als Direktiven in seiner Datei, gleich hinter dem Liedkopf –
und nur, wenn sie gesetzt sind:

    {title: Clementine}
    {artist: Percy Montrose}
    {transpose: 2}                 Transposition (offizielles ChordPro)
    {x_accidentals: flat}          Schreibweise ♯/♭ (nur Liederbuch)
    {x_notiz: Capo 2, alle singen mit}

Andere Programme ignorieren `x_`-Direktiven, so sieht es ChordPro vor. Eine Setliste sieht so aus:

    # Setliste „Lagerfeuer Samstag“ – eine Zeile pro Lied (Datei im Ordner Lieder)
    Kein schöner Land.cho
    Clementine - Percy Montrose.cho
      Transposition: 2
      Notiz: Capo 2, alle singen mit

Alles lässt sich auch **direkt auf dem Server** bearbeiten (z. B. im Editor über die
Netzwerkfreigabe der NAS): Geänderte Dateien übernimmt der nächste Abgleich, **neue `.cho`-Dateien**
werden neue Lieder (ohne `{title:}` gilt der Dateiname als Titel), **gelöschte Dateien** landen in
der App im Papierkorb – außer das Lied wurde auf einem Gerät inzwischen geändert, dann wird es
wieder hochgeladen. Ändert sich der Titel, wird die Datei umbenannt; andere Geräte erkennen das am
gleichen Liedtext. Dazu merkt sich jedes Gerät, welche Dateien es beim letzten Abgleich gesehen hat.
Ältere Ablagen (alles in einer `Liederbuch.json` oder Verzeichnis + Liedtexte) werden beim ersten
Abgleich automatisch umgestellt; ältere App-Versionen melden danach „bitte App neu laden“, statt
etwas zu überschreiben.

- **Adresse** bei Nextcloud: `https://<server>/remote.php/dav/files/<benutzer>/Liederbuch/`
  (steht in Nextcloud unten links unter *Dateien-Einstellungen → WebDAV*).
- **App-Passwort** nehmen (Nextcloud: *Persönliche Einstellungen → Sicherheit → Neues App-Passwort*),
  nicht das Hauptpasswort – es wird auf dem Gerät gespeichert. „Trennen“ löscht es wieder.
- **Nur https** (außer `localhost`), damit das Passwort nicht unverschlüsselt übertragen wird.
- **Mehrere Personen:** den Ordner in der Nextcloud teilen; alle tragen dieselbe Adresse ein.
  Gemeinsame Liederbücher mit Einladung per E-Mail gibt es nur über Google Drive.

**Wichtig – CORS:** Die App läuft im Browser und spricht den Server direkt an. Das erlaubt der
Browser nur, wenn der Server Zugriffe von der Adresse der App zulässt. Nötig sind diese Antwort-Köpfe
(auch auf `OPTIONS`-Anfragen):

    Access-Control-Allow-Origin:   https://janschke0815.github.io
    Access-Control-Allow-Methods:  GET, HEAD, PUT, DELETE, MKCOL, PROPFIND, OPTIONS
    Access-Control-Allow-Headers:  Authorization, Content-Type, Depth, If-Match, If-None-Match
    Access-Control-Expose-Headers: ETag

Nextcloud sendet sie von sich aus nicht. Bei einem eigenen Server lassen sie sich im Webserver
(Apache/nginx) eintragen oder über eine Nextcloud-App wie *WebAppPassword*. Bei fertigen
Speicherangeboten, deren Server man nicht selbst verwaltet, geht das meist nicht (z. B. GMX
Mediacenter: verlangt schon für die Vorabfrage ein Passwort) – dort meldet die App „Server nicht
erreichbar … (CORS)“.

**QNAP-NAS:** Schritt-für-Schritt-Anleitung mit einem kleinen Caddy-Container, der die Freigabe
ergänzt und automatisch ein Zertifikat holt: [docs/webdav-qnap.md](docs/webdav-qnap.md). Das
Caddyfile dort passt mit anderen Adressen auch für andere NAS oder Server.

## Aufbau

Reines JavaScript (ES-Module) ohne Framework. [Vite](https://vite.dev) dient als Entwicklungsserver
und fasst beim Bauen alles zu wenigen Dateien in `dist/` zusammen. Abhängigkeiten zeigen nur nach unten –
`core` kennt nichts (außer den Texten in `i18n`), `formats` kennt `core`, `storage`/`sync` kennen beide, die Oberfläche kennt alles.

    src/core/       reine Musik- und Textlogik ohne Bildschirm: ChordPro-Parser, Akkorde, Capo,
                    Harp-Tabs, Wiederholungen, Liedinfo bearbeiten, Sortierung, Spielmodus-Rechnungen,
                    Textfunktionen (text.js)
    src/formats/    Dateiformate: .cho-Dateien und Dateinamen, ZIP, Sicherung, Text-/UG-Import, Bild/PDF (page-layout.js),
                    Lesezeichen „Ins Liederbuch“, Export als Text, Akkord- und Harp-Fassung zusammenführen
    src/render/     Lied -> HTML (Vorschau, Spielmodus, Druck), Griffbilder, Noten (abc-view.js, abcjs)
    src/print/      Seitenumbruch, Deckblatt, Inhaltsverzeichnis, Druck-CSS, Druckschriften
    src/settings/   Darstellungs-Einstellungen (prüfen, speichern, als CSS-Variablen anwenden)
    src/i18n/       Sprachen: de.js (Vorlage), en.js, index.js (t(), Sprachwahl), page.js (übersetzt index.html
                    über data-i18n-Attribute, läuft als erstes Modul)
    src/storage/    IndexedDB hinter einer Schnittstelle: Lieder, Setlisten; all-books.js: alle Bücher zusammen
    src/sync/       Abgleich (sync-engine.js), Google Drive, Dropbox, WebDAV (webdav.js: Lieder <-> Dateien,
                    webdav-client.js: HTTP)
    src/ui/         Hauptansicht, ein Modul pro Aufgabe:
                      app-state.js   Liederbuch, Datenbanken, geöffnetes Lied
                      dom.js         kleine Hilfen: $, toast, ask(dialog) …
                      song.js        Lied öffnen/speichern, Vorschau, Transponieren, Liedinfo
                      list.js        Liederliste (Suche, Tags, Sortierung); chord-filter.js „Was kann
                                     ich spielen?“; list-select.js + selection.js Mehrfachauswahl
                      view.js        Handy-Reiter, Bereiche ausblenden, Menü
                      language.js    Sprachauswahl unter Einstellungen → App
                      song-actions.js, snippets.js, preview-tools.js, paste.js, add-songs.js,
                      files.js, trash.js, share.js, capo-help.js, context-menus.js,
                      abo.js (abonnieren, nur lesen), publish.js (für eine Gruppe veröffentlichen)
                      shortcuts.js   alle Tastenkürzel (daraus auch die Übersicht „?“)
                      app-keys.js    was die Kürzel der Hauptansicht tun
    src/styles/     CSS, eine Datei pro Bereich; Reihenfolge der <link> in index.html zählt
    src/app.js      Einstieg: steckt alles zusammen, öffnet das erste Lied
    src/prefs.js    alles, was pro Gerät gemerkt wird (localStorage), mit Standardwerten
    src/types.js    Beschreibung der Datensätze (nur für den Editor)
    src/play-mode.js, print-ui.js, setlist-ui.js, settings-ui.js   größere Bereiche
    src/sync-ui.js  Cloud: Abgleich, Mitglieder, Einladungen (Briefkasten: sync/invite-box.js); books-ui.js: Liederbücher (Auswahl, Verwaltung)
    src/pwa.js      Service Worker anmelden, Offline-Hinweis, Installieren
    public/         wird unverändert nach dist/ kopiert:
                      sw.js                 Service Worker (Cache „Netz zuerst“)
                      soundfont/            Klavier-Samples für „Melodie abspielen“ (CC BY 3.0, siehe LIESMICH)
                      manifest.webmanifest  App-Name, Icons, Dateitypen
                      icons/                App-Icons (icon.svg ist die Vorlage)
    tests/          Browser-Tests (tests/index.html öffnen oder `npm test`, siehe tools/run-tests.mjs)
    tools/          make-docs.py (API-Dokumentation erzeugen), nas-update.sh (NAS holt neue Fassung),
                    css-snapshot.js (CSS-Umbauten vorher/nachher vergleichen)
    docs/           architektur.md, api/ (erzeugt), Anleitung QNAP

Neue gespeicherte Werte gehören in `src/prefs.js`, neue Tastenkürzel in `src/ui/shortcuts.js`, neue Texte der
Oberfläche in `src/i18n/de.js` und `en.js` (im Code `t('schlüssel')`, in `index.html` `data-i18n="schlüssel"`).
Einheitliche Schreibweise: `.editorconfig` und `.prettierrc.json` (z. B. `npx prettier --write src`).

## Fahrplan

1. ✅ Import-Parser (Akkorde über Text -> ChordPro), ChordPro-Parser, Vorschau, Transponieren
2. ✅ Speicherung: IndexedDB, Liederliste, Suche, Transposition pro Lied, Sichern/Öffnen (JSON-Sicherung, ChordPro-, Textdateien)
3. ✅ PWA: Manifest, Icons, Service Worker (offline), „App installieren“, Dateien öffnen mit der App
4. ✅ Einstellungen: Schrift und Größe für Text und Akkorde, Akkordfarbe, fett, Zeilenabstand,
   Refrain-Stil (Balken, eingerückt, fett, Rahmen), Abschnittsnamen, Papier, Spalten, Ränder
5. ✅ Druck: Auswahl, Deckblatt, Inhaltsverzeichnis mit Seitenzahlen, jedes Lied auf neuer Seite,
   ein-/zweispaltig, A4/A5/Letter, Ränder – eigener Seitenumbruch (src/print/paginate.js), kein Paged.js nötig
6. ✅ Cloud-Sync über Google Drive (weitere Anbieter optional)
7. ✅ Liederbuch über WebDAV synchronisieren (Nextcloud u. a., Server muss CORS erlauben)
8. ✅ Mundharmonika-Tabs ([-4] …) und Gitarren-Tabs getrennt ein-/ausblendbar
9. ✅ Schriftart und -größe in der Druckvorschau einstellbar (nur für den Druck)
10. ✅ Harp-Tabs importieren (auch Akkord- und Harp-Zeile übereinander); Akkorde und Harp-Tabs wahlweise in einer oder zwei Zeilen
11. ✅ Dateien passend für Windows: Sync-Datei, Sicherung und geteilte Lieder eingerückt und mit CR LF
12. ✅ WebDAV: reine ChordPro-Ablage – eine `.cho`-Datei pro Lied (Einstellungen als Direktiven), Setlisten als `.txt`, keine Daten-JSON; alles auch direkt auf dem Server bearbeitbar
13. ✅ Versionsanzeige: in den Einstellungen und am App-Namen (`src/version.js`)
14. ✅ Bedienbarkeit (1.22): Handy-Ansicht (Liedinfo, Bausteine, Spielmodus-Leiste, größere Knöpfe),
    Sortierung, Warnung bei doppelten Liedern, Tastenkürzel-Übersicht, nächstes Lied im Spielmodus,
    Schriftgröße pro Lied, klarere Cloud-Fehler, „Drucken / PDF“ direkt aus dem Druckdialog, Import-Bericht
15. ✅ Wartbarkeit (1.23): `app.js` in Module unter `src/ui/` aufgeteilt, Dateiformate in `src/formats/`,
    gemeinsame Hilfen (`ui/dom.js`, `core/text.js`), gespeicherte Werte zentral (`prefs.js`), Tastenkürzel
    aus einer Tabelle, CSS nach Bereichen (`src/styles/`), Spielmodus-Rechnungen und WebDAV-HTTP getrennt
16. ✅ Einfügen von harptabs.com (1.24): Akkord-, Harp- und Textzeile werden eine Zeile; Schreibweisen
    `-6-6`, `7,8`, `-3"` erkannt; Intro/Solo endet vor dem Liedtext
17. ✅ Einstellungen übersichtlicher (1.25): Bereiche nach Fragen (Anzeigen, Liedtext, Akkorde,
    Titel & Interpret, Druck, App), abhängige Optionen ausgegraut; Gitarren-Akkorde ausblendbar
18. ✅ Liederbücher abonnieren (1.26): für private Gruppen veröffentlichen (WebDAV-Ordner oder Datei),
    per Einladungslink abonnieren, nur lesen, automatisch aktualisieren, Lieder ins eigene Buch kopieren
19. ✅ Cloud-Dialog übersichtlicher (1.27): Bereiche „Liederbücher auf diesem Gerät“, „Abgleich zwischen
    Geräten“, „Mitglieder“, „Für eine Gruppe veröffentlichen“; Abo-Adresse und „Abo beenden“ dort
20. ✅ Dropbox als Speicherort (1.28): Anmeldung per PKCE ohne eigenen Server, bleibt verbunden,
    Datei im App-Ordner
21. ✅ Umstellung auf Vite (2.0): Entwicklungsserver mit automatischem Neuladen, gebaute App in `dist/`,
    GitHub Pages baut selbst; Grundlage für fertige Bibliotheken (z. B. Google-Anmeldung, Live-Modus)
22. ✅ Google Drive neu (2.1): nur noch „Mit Google anmelden“ (OAuth 2 im Browser, iPhone per Weiterleitung),
    Einladung per E-Mail als Leser oder Bearbeiter mit Link, Leserechte setzt Google durch;
    Abo liefert Transposition mit
23. ✅ Mehrere Liederbücher (2.2): beliebig viele eigene Liederbücher, jedes mit eigenem Speicherort
    (Gerät, Google Drive, Dropbox, WebDAV) und eigenem Konto; umbenennen, entfernen
24. ✅ Live-Modus fürs Lagerfeuer (2.3): ein Gerät wählt das Lied, alle anderen sehen es sofort; Beitritt
    per QR-Code/Link ohne Konto, Lied wird verschlüsselt über öffentliche MQTT-Server mitgeschickt
    (statt Peer-to-Peer: das scheitert im Mobilfunk oft); Mitsinger transponieren zusätzlich für sich
25. ✅ Noten im Liederbuch, Stufe 1 (2.4): Melodie als ABC-Notation im Lied (`{start_of_abc}`), gezeichnet
    mit abcjs (nur bei Bedarf geladen) in Vorschau, Spielmodus und Druck, transponierbar, mit ▶ abspielbar
    (Klavier-Samples in der App, offline); Baustein „Noten“, ABC-Hilfe in der Syntax-Übersicht.
    Melodie → Harp-Tabs (2.4.2): passende Harp vorschlagen, Tabs über den Silben einfügen (`core/harp-melody.js`).
    Später: Stufe 3 – Scan/Foto direkt in Noten, sobald es brauchbare Lösungen im Browser gibt
26. ✅ Noten holen statt abschreiben, Stufe 2 (2.5): Dialog „Noten einfügen“ – MusicXML (.musicxml, .xml,
    gepacktes .mxl) aus MuseScore, Sibelius, Notenscan-Apps oder Downloads wird im Browser in ABC umgewandelt
    (eigener Wandler `core/musicxml.js`: Melodiestimme, Akkordsymbole, Liedtext, Wiederholungen, Triolen);
    ABC aus dem Internet wird aufgeräumt, mehrere Stücke zur Auswahl (`core/abc-import.js`); Vorschau,
    fehlende Liedinfo (Titel, Tonart, Takt, Tempo) wird übernommen; ganzes Notenstück in den Editor
    eingefügt → Dialog öffnet sich
27. ✅ Liederbücher und Cloud in einem Dialog (2.6): Liste mit Speicherort, Statuspunkt und ⋯-Menü,
    „Hinzufügen …“ (neu, Einladung, Abo, aus Google Drive einzeln), darunter Abgleich und Teilen des geöffneten
    Buchs; Mitglieder auch für Leser, „Einladung offen“ an noch nicht angenommenen Einladungen, Briefkasten wird
    beim Entfernen eines Mitglieds geleert; Abo-Stand mit Link; mehrere Einladungen als Liste; eigene Rückfragen
    statt Browser-Fenstern (`askConfirm`/`askText` in ui/dom.js)
28. ✅ Harp-Hilfe (2.7): Mundharmonika-Tabs auf einer Harp in anderer Tonart spielen – gleiche Tabs und das
    Lied wandert mit, oder gleiche Tonart und die Tabs werden umgeschrieben (Bendings/fehlende Töne angezeigt);
    `{harp: C}` im Lied, sonst geschätzt; eigene Harps merken; „Harp C“ über der Vorschau öffnet den Dialog
29. ✅ Doppelseiten im Druck (2.8): mehrseitige Lieder beginnen links (Seite 1 = rechts), Vorschau
    aufgeschlagen nebeneinander; Leerseiten automatisch oder Markierung „beginnt rechts“; „Automatisch anordnen“ (A–Z mit kleinsten Umstellungen statt Leerseiten);
    eigene Reihenfolge (↑ ↓ im Druckdialog, Rechtsklick in der Vorschau), Seitenzahlen und Verzeichnis passen sich an
30. ✅ Einfache Ansicht und Expertenmodus (2.9): Schalter unter Einstellungen → App blendet die komplizierteren
    Funktionen für den Einstieg aus (Inhalte bleiben sichtbar), Mundharmonika als eigener Schalter,
    deutlicher Hinweis in „So geht's los“ und ⋯ → „Mehr Funktionen …“
31. ✅ Ideen aus SongbookPro (2.10): bekannte Griffe ohne Griffbild („Kann ich“), Ukulele und Linkshänder,
    Liednummern (`{meta: number}`, Sortierung, Suche, Inhaltsverzeichnis, „Nummerieren“), Link zum Anhören mit
    QR-Code im Druck, zufälliges Lied und Setliste mischen, Suche nach Anfangsbuchstaben, Ablauf der Abschnitte
    (`{meta: order}`), Setlisten mit Datum und Anheften, Erinnerung an die Sicherung; 2.10.1: Urheberrecht unter dem
    Lied, Setlisten-Einträge ohne Lied („Pause“), Suche nach Tonart („Tonart G“), Druck schwarz-weiß, Statistik
    („Oft gespielt“)
32. ✅ Lied aus Bild oder PDF (2.11): Foto, Scan, Bildschirmfoto oder PDF im Einfügen-Dialog, per Ziehen,
    *Datei öffnen* oder Strg+V; PDF-Text direkt (pdf.js), sonst Texterkennung im Browser (Tesseract, Dateien in
    `ocr/`); Akkorde werden über die x-Lage auf den Buchstaben darunter gesetzt (auch bei Proportionalschrift);
    zweispaltige Seiten Spalte für Spalte, Lesefehler in Akkordzeilen werden gerichtet
33. ✅ Akkord- und Harp-Fassung zusammenführen (2.12): im Einfügen-Dialog zweite Fassung dazu, die App erkennt
    Akkorde und Tabs und legt sie über dieselben Silben; fehlen in einer Strophe Akkorde oder Tabs, kommen sie nach
    dem Schema einer passenden Strophe dazu; Intro nur mit Tabs und Liedkopf aus beiden
34. ✅ Akkord-Modus mächtiger (2.13): angeklickte Akkorde und Harp-Tabs verschieben (◀ ▶, Pfeiltasten), ziehen
    und mit Entf löschen; Text der Zeile direkt im Akkord-Modus ändern (✎ Text, Doppelklick), Akkorde und Tabs
    bleiben an ihren Buchstaben; neue Zeile darunter, Zeile löschen
35. ✅ Alle Liederbücher (2.14): Gesamtansicht aller Liederbücher in der Auswahl oben, nach Buch gegliedert,
    Suche über alle Bücher, Lied mit einem Klick im eigenen Buch öffnen; nur zum Ansehen, Spielen, Drucken, Kopieren
36. ✅ Mehrsprachigkeit (2.15): alle Texte der Oberfläche in Sprachdateien (`src/i18n/de.js`, Zugriff über `t('schlüssel')`),
    zuerst Englisch; Sprache folgt dem Browser und ist unter Einstellungen → App umstellbar. Schrittweise nach
    Bereichen umbauen (Kopfleiste, Liste, Menü → Dialoge → Hilfetexte); ein Test meldet fehlende Übersetzungen.
    Stufe 1 (2.15.0): Grundgerüst, Kopfleiste, Menü, Liederliste, „So geht's los“, Einstellungen → App.
    Stufe 2 (2.15.1): alle festen Texte in `index.html` – Editor, Vorschau, sämtliche Dialoge, Spielmodus, Druckansicht.
    Stufe 3 (2.15.2): Texte aus dem Code – Meldungen, Rückfragen, Menüs, Statuszeilen, Tastenkürzel-Übersicht;
    Mengen mit Einzahl/Mehrzahl, Datum nach Sprache.
    Stufe 4 (2.15.3): Liedinhalte (Bausteine, Liedkopf, Druck, Beispiellied, Notennamen) und Fehlermeldungen
    aus Cloud, Speicher und Dateiformaten. 2.15.4: englische Datenschutzerklärung (`public/privacy.html`).
    2.15.7: Spanisch, Französisch, Italienisch; Sprachen außer Deutsch werden nachgeladen (App wird nicht größer).
    Offen: Übersetzungen gegenlesen lassen
37. ✅ Direkt-Abgleich (2.16): Anmeldung mit 12 Wörtern, Ende-zu-Ende verschlüsselter Abgleich mit Evolu über dessen
    kostenloses Relay. Name und Passwort sind fertig gebaut, aber ausgeblendet, bis in `src/sync/config.js` ein Kontoserver
    steht (`server/`, Anleitung `docs/konto-server.md`). Offen: Liederbücher zwischen Konten teilen
