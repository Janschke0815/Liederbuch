# API-Dokumentation

Automatisch erzeugt aus den Kommentaren im Quelltext – **nicht von Hand bearbeiten**, sondern die
Kommentare ändern und `python tools/make-docs.py` ausführen. Wie alles zusammenhängt, steht in
[../architektur.md](../architektur.md).

140 Module, 619 exportierte Funktionen, Konstanten und Klassen.

## `src/` – Einstieg und größere Bereiche der Oberfläche

| Modul | Inhalt |
|---|---|
| [`account-ui.js`](account-ui.md) | „Direkt-Abgleich“ (im Code: Konto, account) im Cloud-Dialog: anmelden mit 12 Wörtern, abmelden. |
| [`app.js`](app.md) | Einstieg der App: steckt die Teile der Oberfläche zusammen und öffnet das erste Lied. |
| [`books-ui.js`](books-ui.md) | Liederbücher: Auswahl in der Kopfleiste (mit Optionen per Rechtsklick), Dialog „Liederbücher“ (Liste, Umbenennen, Entfernen, Abo-Angaben) und „Neues Liederbuch“. |
| [`books.js`](books.md) | Mehrere Liederbücher auf einem Gerät. |
| [`context-menu.js`](context-menu.md) | Kontextmenü: Rechtsklick (Maus), langes Drücken (Touch) oder Menütaste / Umschalt+F10. |
| [`live-ui.js`](live-ui.md) | Live-Modus: Dialog (Vorsingen / Mitsingen), „LIVE“-Anzeige in der Kopfleiste, Mitsinger-Ansicht im Spielmodus. |
| [`metronome.js`](metronome.md) | Metronom mit Web Audio: genaue Zeitplanung (vorausplanen statt setInterval-Klicks), betonte Eins je nach Taktart. |
| [`modes.js`](modes.md) | Funktionsumfang: einfache Ansicht oder Expertenmodus, Mundharmonika-Werkzeuge an oder aus. |
| [`play-mode.js`](play-mode.md) | Spielmodus: Vollbild nur mit dem Lied, automatisches Scrollen, Bildschirm bleibt an, Blättern per Tastatur oder Bluetooth-Fußpedal (die senden Bild-/Pfeiltasten). |
| [`prefs.js`](prefs.md) | Alles, was sich die App pro Gerät im Browser merkt (localStorage) – an einer Stelle. |
| [`print-ui.js`](print-ui.md) | Druckdialog (Auswahl + Optionen) und Druckvorschau. |
| [`pwa.js`](pwa.md) | PWA: Service Worker anmelden, Offline-Hinweis, "App installieren". |
| [`sample.js`](sample.md) | Beispiellied für ein leeres Liederbuch (gemeinfrei) und Vorlage für „Neues Lied“ – Abschnittsnamen in der Sprache der App (src/i18n). |
| [`setlist-ui.js`](setlist-ui.md) | Setlisten in der linken Spalte: Übersicht, Bearbeiten (Reihenfolge, Notiz, eigene Transposition), Spielen und Drucken in Setlisten-Reihenfolge. |
| [`settings-ui.js`](settings-ui.md) | Einstellungsdialog mit Live-Muster. |
| [`sync-ui.js`](sync-ui.md) | Cloud: Knopf in der Kopfleiste, Dialog (verbinden, Mitglieder, einladen), Abgleich des geöffneten Liederbuchs und die Leiste „nur lesen“. |
| [`types.js`](types.md) | Beschreibung der wichtigsten Datensätze – nur für Editoren wie VS Code (Autovervollständigung, Hinweise bei Tippfehlern). |
| [`version.js`](version.md) | Version der App – bei jeder veröffentlichten Änderung erhöhen (und das Datum anpassen). |

## `src/ui/` – Hauptansicht – ein Modul pro Aufgabe

| Modul | Inhalt |
|---|---|
| [`ui/abc-tap.js`](ui/abc-tap.md) | Noten per Antippen ändern – im Akkord-Modus (PC: Knopf „Akkorde“ über der Vorschau, Handy: Bearbeiten → „Akkorde“), wie bei „Noten prüfen“ nach dem Bild-Import. |
| [`ui/abo.js`](ui/abo.md) | Abonnierte Liederbücher: per Einladungslink abonnieren, regelmäßig aktualisieren, beenden. |
| [`ui/add-songs.js`](ui/add-songs.md) | Neue Lieder anlegen – mit Nachfrage, wenn es Titel und Interpret schon gibt (eingefügter Text, Lesezeichen von Ultimate Guitar, ChordPro-/Textdateien). |
| [`ui/all-books.js`](ui/all-books.md) | Gesamtansicht „Alle Liederbücher“ (ab 2.14): Leiste über der Liste mit Anzahl und „In … öffnen“, und der Sprung vom Lied in sein eigenes Liederbuch (dort lässt es sich bearbeiten). |
| [`ui/app-keys.js`](ui/app-keys.md) | Tastenkürzel der Hauptansicht (die des Spielmodus stehen in play-mode.js). |
| [`ui/app-state.js`](ui/app-state.md) | Gemeinsamer Zustand der Oberfläche: welches Liederbuch, seine Datenbanken und das gerade geöffnete Lied. |
| [`ui/capo-help.js`](ui/capo-help.md) | Capo-Hilfe: schlägt Capo-Lagen vor, in denen das Lied mit möglichst einfachen Griffen klingt wie bisher. |
| [`ui/chord-filter.js`](ui/chord-filter.md) | „Was kann ich spielen?“ über der Liederliste: Filter nach Griffen, die man kann (optional mit Capo). |
| [`ui/chord-strip.js`](ui/chord-strip.md) | Akkord-Leiste über dem Texteditor: die Akkorde des Liedes und (heller) Vorschläge aus seiner Tonart. |
| [`ui/chord-tap.js`](ui/chord-tap.md) | Akkorde per Antippen. |
| [`ui/context-menus.js`](ui/context-menus.md) | Kontextmenüs (Rechtsklick / langes Drücken) für Lieder in der Liste und für die Vorschau, außerdem Doppelklick (spielen) und Entf (löschen) in der Liste. |
| [`ui/dom.js`](ui/dom.md) | Kleine Hilfen für die Oberfläche – von allen ui-Modulen gemeinsam genutzt. |
| [`ui/files.js`](ui/files.md) | Dateien öffnen (Sicherung als ZIP oder JSON, ChordPro- und Textdateien) und Sichern als ZIP. |
| [`ui/harp-from-notes.js`](ui/harp-from-notes.md) | „Harp“ am Notenabschnitt der Vorschau: Melodie in Mundharmonika-Tabs umwandeln (core/harp-melody.js). |
| [`ui/harp-help.js`](ui/harp-help.md) | Harp-Hilfe: Mundharmonika-Tabs auf einer Harp in anderer Tonart spielen (core/harp-transpose.js). |
| [`ui/install-help.js`](ui/install-help.md) | Installieren-Hilfe: Welche Schritte passen zu diesem Gerät und Browser? |
| [`ui/language.js`](ui/language.md) | Sprache der Oberfläche (Fahrplan 36): Auswahl unter Einstellungen → App. |
| [`ui/list-select.js`](ui/list-select.md) | Mehrfachauswahl in der Liederliste: welche Lieder markiert sind und wie sich das ändert (Klick im Auswahlmodus, Strg/⌘+Klick, Umschalt+Klick für einen Bereich, „Alle“). |
| [`ui/list.js`](ui/list.md) | Liederliste links: Suche, Tag-Filter, Sortierung, Einträge, Kopf weggleiten lassen. |
| [`ui/modes-ui.js`](ui/modes-ui.md) | Bedienung des Funktionsumfangs (src/modes.js): Schalter unter Einstellungen → App, Hinweise in „So geht's los“, ⋯ → „Mehr Funktionen …“. |
| [`ui/notes-import.js`](ui/notes-import.md) | Dialog „Noten einfügen“ (Baustein „Noten“ über dem Editor): MusicXML-Datei oder ABC aus dem Internet als Notenabschnitt ins Lied holen (core/abc-import.js, core/musicxml.js), mit Vorschau. |
| [`ui/omr-review.js`](ui/omr-review.md) | „Noten prüfen“: nach dem Lesen eines Notenblatts das Bild mit den erkannten Notenzeilen und Noten zeigen. |
| [`ui/paste.js`](ui/paste.md) | Text einfügen: Akkorde-über-Text (z. |
| [`ui/preview-tools.js`](ui/preview-tools.md) | Werkzeuge an der Vorschau: Vergrößern/Verkleinern und Metronom (Klick auf Takt/Tempo). |
| [`ui/publish.js`](ui/publish.md) | „Für eine Gruppe veröffentlichen“: Lieder (alle, nach Tag oder aus einer Setliste) als Abo-Datei in den Sync-Ordner (WebDAV) legen oder herunterladen, und den Einladungslink zum Weitergeben zeigen. |
| [`ui/restore-file.js`](ui/restore-file.md) | Lieder aus einer Abgleich-Datei zurückholen, z. |
| [`ui/scan-import.js`](ui/scan-import.md) | Lied aus Bild oder PDF: Text lesen, zu „Akkorde über dem Text“ setzen und im Einfügen-Dialog zeigen – dort prüft und korrigiert man, bevor das Lied angelegt wird. |
| [`ui/selection.js`](ui/selection.md) | Mehrfachauswahl in der Liederliste: Leiste unten (Anzahl, Alle, Aktionen, Löschen) und die Aktionen für alle ausgewählten Lieder – löschen (mit Rückgängig), in ein anderes Liederbuch kopieren, zu einer Setliste hinzufügen (song-actions.js). |
| [`ui/share-with.js`](ui/share-with.md) | „Mit anderen teilen“: ein Einstieg, der zuerst fragt, ob die anderen mitbearbeiten (gemeinsames Liederbuch über Google Drive) oder nur lesen sollen (Abo) – und dann in den passenden bestehenden Ablauf führt (Cloud-Dialog „Mitglieder“, „Neues Liederbuch“, „Veröffentlichen …“). |
| [`ui/share.js`](ui/share.md) | Lied teilen: über das Teilen-Menü des Geräts, als ChordPro-Datei, als Text oder als PDF – jeweils in der aktuellen Transposition. |
| [`ui/shortcuts.js`](ui/shortcuts.md) | Alle Tastenkürzel an einer Stelle: Daraus entstehen die Tasten-Abfrage (app-keys.js, play-mode.js) und die Übersicht im Dialog „Tastenkürzel“. |
| [`ui/snippets.js`](ui/snippets.md) | Bausteine über dem Editor: Akkord, Strophe, Refrain, Bridge, Tab, Noten, Wiederholung, Hinweis – und die Übersicht der ChordPro-Syntax („?“). |
| [`ui/song-actions.js`](ui/song-actions.md) | Was man mit ganzen Liedern tun kann: anlegen, löschen, duplizieren, zu einer Setliste hinzufügen, in ein anderes Liederbuch kopieren. |
| [`ui/song.js`](ui/song.md) | Das geöffnete Lied: öffnen, automatisch speichern, Vorschau, Transponieren und die Liedinfo (Titel, Capo, Takt … über dem Editor). |
| [`ui/toolbar.js`](ui/toolbar.md) | Kopfleiste: angeheftete Aktionen beschriftet neben dem Menü „⋯“ (breiter Bildschirm). |
| [`ui/trash.js`](ui/trash.md) | Papierkorb: gelöschte Lieder wiederherstellen oder endgültig löschen. |
| [`ui/versions.js`](ui/versions.md) | Frühere Fassungen: Was der Abgleich an einem Lied ersetzt hat, ansehen und zurückholen (sync/song-versions.js). |
| [`ui/view.js`](ui/view.md) | Aufteilung des Bildschirms: Handy-Reiter (Lieder / Bearbeiten / Ansehen), Editor ausblenden, Menü „⋯“ am Handy. |

## `src/core/` – Reine Musik- und Textlogik (ohne Bildschirm, gut testbar)

| Modul | Inhalt |
|---|---|
| [`core/abc-edit.js`](core/abc-edit.md) | Einzelne Noten im ABC-Text ändern (für „Noten antippen“ im Akkord-Modus, ui/abc-tap.js): höher, tiefer, Länge, Punkt, Vorzeichen, Note ↔ Pause, löschen, Note oder Taktstrich danach einfügen. |
| [`core/abc-import.js`](core/abc-import.md) | Fertige Noten ins Lied holen: ABC aus dem Internet (abcnotation.com, Volkslied-Sammlungen …) oder eine MusicXML-Datei. |
| [`core/abc.js`](core/abc.md) | Noten als ABC-Notation im ChordPro-Text ({start_of_abc} … {end_of_abc}, Kurzform {soa}/{eoa}). |
| [`core/backup-reminder.js`](core/backup-reminder.md) | Erinnerung an eine Sicherung: Wer ohne Cloud-Abgleich arbeitet, hat seine Lieder nur in diesem Browser – geht der verloren (neues Handy, Browserdaten gelöscht), sind sie weg. |
| [`core/capo.js`](core/capo.md) | Capo-Hilfe: In welchem Bund liegt das Lied mit möglichst einfachen Griffen? |
| [`core/chord-place.js`](core/chord-place.md) | Akkorde per Antippen setzen: eine Stelle im sichtbaren Liedtext (Zeile + Spalte) wird in den ChordPro-Text übersetzt. |
| [`core/chord-shapes.js`](core/chord-shapes.md) | Gitarrengriffe (Standardstimmung EADGBE) für Griffbilder und die Capo-Hilfe; Ukulele-Griffe (GCEA) werden aus den Tönen des Akkords gesucht. |
| [`core/chord-suggest.js`](core/chord-suggest.md) | Akkorde schneller setzen: Vorschläge aus der Tonart des Liedes und Akkorde einer Strophe auf eine andere übertragen. |
| [`core/chordpro.js`](core/chordpro.md) | ChordPro-Parser: Text -> Song-Modell. |
| [`core/chords.js`](core/chords.md) | Akkord-Erkennung und Transposition. |
| [`core/fuzzy.js`](core/fuzzy.md) | Fehlertolerante Suche: findet „Amazng Grase“, „Haleluja“ oder „Bohemien Rapsody“ trotzdem. |
| [`core/harp-melody.js`](core/harp-melody.md) | Melodie (ABC-Notation) → Mundharmonika-Tabs für eine diatonische 10-Kanal-Harp (Richter-Stimmung). |
| [`core/harp-transpose.js`](core/harp-transpose.md) | Harp-Hilfe: Mundharmonika-Tabs auf einer Harp in einer anderen Tonart spielen. |
| [`core/harp.js`](core/harp.md) | Mundharmonika-Tabs (Harp-Tabs): Kanalnummern über dem Text, als ChordPro-Anmerkung in eckigen Klammern. |
| [`core/meta-edit.js`](core/meta-edit.md) | Kopfangaben ({title:}, {capo:}, {time:} …) direkt im ChordPro-Text lesen und setzen. |
| [`core/modes.js`](core/modes.md) | Einfache Ansicht oder Expertenmodus, Mundharmonika-Werkzeuge an oder aus: Startwerte beim ersten Start einer Version, die das kennt. |
| [`core/musicxml.js`](core/musicxml.md) | MusicXML → ABC: Noten aus MuseScore, Sibelius, Finale, Notenscan-Apps oder Downloads (musescore.com, IMSLP …) als Notenabschnitt ins Lied holen. |
| [`core/play-scroll.js`](core/play-scroll.md) | Rechnungen für den Spielmodus – ohne Bildschirmzugriff, damit sie sich testen lassen. |
| [`core/playable.js`](core/playable.md) | "Was kann ich spielen?": Lieder, die nur aus bekannten Griffen bestehen (optional mit Capo). |
| [`core/repeat.js`](core/repeat.md) | Wiederholungsangaben wie "2×", "x2", "(2x)", "2 mal" am Ende eines Textes. |
| [`core/share-url.js`](core/share-url.md) | Adresse der App für Links, die andere öffnen sollen (Live-Modus, Abo, Einladung). |
| [`core/song-copy.js`](core/song-copy.md) | Mehrere Lieder in ein anderes Liederbuch kopieren: was dort schon steht (gleicher Titel und – falls beide einen haben – Interpret), wird übersprungen. |
| [`core/song-key.js`](core/song-key.md) | Tonart eines Liedes für Liste und Suche („Tonart G“ findet alle Lieder in G – praktisch, um zur Mundharmonika passende Lieder zu finden). |
| [`core/song-list.js`](core/song-list.md) | Liederliste: Sortierung und Erkennen doppelter Lieder. |
| [`core/song-order.js`](core/song-order.md) | Ablauf eines Liedes ({meta: order S1 R S2 R B R}): die Abschnitte stehen nur einmal im Text, Vorschau und Spielmodus zeigen sie in dieser Reihenfolge (Wiederholungen ausgeschrieben). |
| [`core/text.js`](core/text.md) | Textfunktionen, die an mehreren Stellen gebraucht werden: deutsch sortieren, für die Suche vereinfachen, Zeilenenden vereinheitlichen. |
| [`core/toolbar-pins.js`](core/toolbar-pins.md) | Angeheftete Aktionen der Kopfleiste: welche, in welcher Reihenfolge. |
| [`core/undo-history.js`](core/undo-history.md) | Rückgängig/Wiederholen für den Liedtext: eine Folge von Ständen, ein Zeiger darauf. |

## `src/formats/` – Dateiformate: ChordPro-Dateien, ZIP, Sicherung, Import

| Modul | Inhalt |
|---|---|
| [`formats/abo.js`](formats/abo.md) | Abo-Datei: ein Liederbuch, das jemand für einen privaten Kreis veröffentlicht. |
| [`formats/backup.js`](formats/backup.md) | Sicherung als ZIP: lesbare ChordPro-Dateien (wie auf dem WebDAV-Server) + vollständige JSON. |
| [`formats/chordpro-files.js`](formats/chordpro-files.md) | Liederbuch als reine ChordPro-Dateien (wie beim Programm ChordPro selbst): Lieder/<Titel - Interpret>.cho   Liedtext; Einstellungen der App als Direktiven: {transpose: 2}            (offizielles ChordPro) {x_accidentals: flat}     (♯/♭-Schreibweise, nur Liederbuch) {x_notiz: …}              (Notiz, eine Zeile je Direktive) Setlisten/<Name>.txt             eine Zeile pro Lied (Dateiname), darunter eingerückt „Transposition: 2“ und „Notiz: …“; Einträge ohne Lied als „[Pause]“ Andere Programme ignorieren x_-Direktiven (so sieht es der ChordPro-Standard vor). |
| [`formats/export-text.js`](formats/export-text.md) | Lied exportieren: transponierter ChordPro-Text und "Akkorde über dem Text" (z. |
| [`formats/file-format.js`](formats/file-format.md) | Dateien, die Menschen zu sehen bekommen (NAS, Drive, Sicherung, geteilte Lieder), so schreiben, dass sie auch in Windows-Programmen wie dem Editor sauber aussehen: eingerückt und mit Windows-Zeilenumbrüchen (CR LF). |
| [`formats/file-import.js`](formats/file-import.md) | Erkennt, was in einer geöffneten Datei steckt. |
| [`formats/harp-import.js`](formats/harp-import.md) | Mundharmonika-Zeilen aus fremden Quellen lesen (z. |
| [`formats/merge-versions.js`](formats/merge-versions.md) | Zwei Fassungen eines Liedes zusammenführen: eine mit Gitarren-Akkorden, eine mit Harp-Tabs (z. |
| [`formats/omr.js`](formats/omr.md) | Notenerkennung (einfach): aus dem Bild eines Notensystems die Melodie als ABC-Notation lesen. |
| [`formats/page-layout.js`](formats/page-layout.md) | Text mit Positionen (aus einem PDF oder der Texterkennung eines Fotos) -> „Akkorde über dem Text“. |
| [`formats/paste-import.js`](formats/paste-import.md) | Eingefügter Text (z. |
| [`formats/song-files.js`](formats/song-files.md) | Hilfen für „eine Datei pro Lied“ auf einem WebDAV-Server: Dateinamen aus Titel und Interpret, Prüfsummen zum Erkennen von Änderungen, Ordnerliste (PROPFIND) lesen. |
| [`formats/sync-file.js`](formats/sync-file.md) | Abgleich-Datei eines Liederbuchs (Format liederbuch-sync, z. |
| [`formats/ug-bookmarklet.js`](formats/ug-bookmarklet.md) | Lesezeichen „Ins Liederbuch“ (Bookmarklet): läuft auf der Ultimate-Guitar-Seite, die man gerade selbst ansieht, liest Titel, Interpret, Capo, Tonart, Stimmung, Tempo und den Liedtext aus und öffnet das Liederbuch mit dem Einfügen-Dialog (Daten in der Adresse hinter #ug=, sie gehen an keinen Server). |
| [`formats/ug-import.js`](formats/ug-import.md) | Import: "Akkorde über dem Text" (z. |
| [`formats/zip.js`](formats/zip.md) | Kleines ZIP-Modul ohne fremde Bibliothek. |

## `src/render/` – Lied -> HTML

| Modul | Inhalt |
|---|---|
| [`render/abc-view.js`](render/abc-view.md) | Notenabschnitte zeichnen und abspielen (abcjs). |
| [`render/chord-diagram.js`](render/chord-diagram.md) | Griffbild als SVG: 6 Saiten (Ukulele 4), 4–5 Bünde, ○ leer, × nicht anschlagen, Barré als Balken. |
| [`render/song-view.js`](render/song-view.md) | Song-Modell -> DOM. |

## `src/print/` – Druck: Seitenumbruch, Liederbuch, Druckschriften

| Modul | Inhalt |
|---|---|
| [`print/paginate.js`](print/paginate.md) | Seitenumbruch selbst gemacht: Inhalte werden Element für Element in Seiten mit fester Größe (in mm) gegossen und dabei im echten Layout gemessen. |
| [`print/print-fonts.js`](print/print-fonts.md) | Eigene Schrift nur für den Druck (in der Druckvorschau einstellbar). |
| [`print/print-quick.js`](print/print-quick.md) | Druck-Optionen als Schnellwahl: Jede Option im Dialog „Optionen …“ lässt sich mit 📌 in die Leiste über der Druckvorschau heften. |
| [`print/songbook.js`](print/songbook.md) | Druckfertiges Liederbuch: Deckblatt, Inhaltsverzeichnis, ein Lied pro neuer Seite. |
| [`print/spreads.js`](print/spreads.md) | Doppelseiten im Druck: Seite 1 ist eine rechte Seite, gerade Seitenzahlen liegen links. |

## `src/settings/` – Darstellungs-Einstellungen

| Modul | Inhalt |
|---|---|
| [`settings/settings.js`](settings/settings.md) | Layout-Einstellungen: Standardwerte, Prüfung, Speichern, Anwenden. |

## `src/storage/` – Speicher (IndexedDB): Lieder, Setlisten

| Modul | Inhalt |
|---|---|
| [`storage/all-books.js`](storage/all-books.md) | Gesamtansicht „Alle Liederbücher“: ein Speicher, der die Lieder aller Liederbücher zusammen liefert. |
| [`storage/repository.js`](storage/repository.md) | Lieder verwalten: anlegen, ändern, löschen, suchen, Export/Import. |
| [`storage/setlists.js`](storage/setlists.md) | Setlisten: geordnete Auswahl von Liedern, z. |
| [`storage/stores.js`](storage/stores.md) | Speicher-Backends. |
| [`storage/upgrade.js`](storage/upgrade.md) | Gespeicherte Lieder beim Start auf neuere Schreibweisen umstellen. |

## `src/sync/` – Abgleich mit Google Drive und WebDAV

| Modul | Inhalt |
|---|---|
| [`sync/abo-client.js`](sync/abo-client.md) | Abo-Datei vom Server laden – mit Anmeldung, falls der Ordner geschützt ist, und nur, wenn sie sich seit dem letzten Mal geändert hat (ETag). |
| [`sync/account-provider.js`](sync/account-provider.md) | Speicherort „Direkt-Abgleich“ für die Sync-Engine: Jeder Datensatz (Lied, Setliste, Buchname) ist eine Zeile in der verschlüsselten Evolu-Datenbank des Kontos. |
| [`sync/account.js`](sync/account.md) | Eigenes Konto für die App: Anmelden mit Name und Passwort am Kontoserver (Ordner server/), ohne dass der Server Passwort oder Lieder erfährt. |
| [`sync/book-name.js`](sync/book-name.md) | Name eines Liederbuchs mit abgleichen. |
| [`sync/book-settings.js`](sync/book-settings.md) | Wo ein Liederbuch abgeglichen wird: die gespeicherten Einstellungen je Buch (Schlüssel über bookKey, siehe books.js). |
| [`sync/config.js`](sync/config.md) | Google-Zugangsdaten für Google Drive (Einrichtung: docs/google-einrichtung.md). |
| [`sync/dropbox.js`](sync/dropbox.md) | Cloud-Anbieter Dropbox: jedes Liederbuch ist eine JSON-Datei im App-Ordner (Dropbox → Apps → <Name der Dropbox-App> → Liederbuch.json, weitere Bücher „Liederbuch – Name.json“). |
| [`sync/evolu-db.js`](sync/evolu-db.md) | Verbindung zu Evolu (https://evolu.dev): verschlüsselte Datenbank im Browser, die sich über ein Relay mit den anderen Geräten abgleicht. |
| [`sync/google-auth.js`](sync/google-auth.md) | Anmeldung bei Google (OAuth 2) – ganz im Browser, ohne eigenen Server. |
| [`sync/google-drive.js`](sync/google-drive.md) | Speicherschicht Google Drive: jedes Liederbuch ist eine JSON-Datei in Drive (Format liederbuch-sync). |
| [`sync/invite-box.js`](sync/invite-box.md) | Einladungs-Briefkasten: Wer jemanden zu einem gemeinsamen Liederbuch (Google Drive) einlädt, legt zusätzlich eine kleine Nachricht auf den Vermittlungs-Servern des Live-Modus ab. |
| [`sync/song-versions.js`](sync/song-versions.md) | Gemeinsamer Stand und frühere Fassungen der Lieder – nur auf diesem Gerät, in einer eigenen kleinen Datenbank je Liederbuch. |
| [`sync/sync-engine.js`](sync/sync-engine.md) | Abgleich der lokalen Datenbank mit einer gemeinsamen Datei in der Cloud. |
| [`sync/webdav-client.js`](sync/webdav-client.md) | WebDAV über HTTP: Anmeldung, Ordnerliste (PROPFIND), Dateien lesen, schreiben, löschen. |
| [`sync/webdav.js`](sync/webdav.md) | Cloud-Anbieter WebDAV (z. |
