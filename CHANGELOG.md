# Änderungen

Alle Versionen des Liederbuchs, die neueste zuerst. Versionsnummern: **Hauptversion.Fahrplan-Punkt.Korrektur**
(siehe „Fahrplan“ im README). Welche Version läuft, steht in der App unter Einstellungen → Version.

Die Versionsanzeige gibt es seit 1.13.0 – die Nummern davor sind nachträglich nach den Fahrplan-Punkten vergeben.
Ab 2.0 (Umstellung auf Vite) zählt der mittlere Teil die Fahrplan-Punkte seit 2.0: Punkt 22 wird 2.1, Punkt 23 wird 2.2 usw.

---

## 2.16.2 – 30.12.2026 · WebDAV: schneller nach dem Start

- **WebDAV/Nextcloud:** Beim Start lädt die App nicht mehr alle Lieder neu vom Server, sondern nur die, die sich geändert
  haben. Bei großen Liederbüchern ist der Abgleich dadurch sofort fertig statt nach vielen Sekunden.
- **Neues Gerät:** Die Lieder kommen schneller an, weil mehrere Dateien gleichzeitig geladen werden.

## 2.16.1 – 30.12.2026 · Fenster öffnen schneller

- **Lieder mit Noten:** Einstellungen öffnen und schließen zeichnet die Noten nicht mehr jedes Mal neu, sondern nur, wenn
  sich an ihnen etwas ändert. Auch die Schieberegler laufen flüssiger; die Noten ziehen nach, sobald der Regler ruht.
- **Große Liederbücher:** Fenster gehen schneller auf und zu, weil der Browser nur noch die sichtbaren Zeilen der
  Liederliste berechnet.
- **Einstellungen beim ersten Öffnen:** Das Fenster ist sofort da, die Noten im Muster folgen kurz danach.

## 2.16.0 – 30.12.2026 · Direkt-Abgleich mit 12 Wörtern

- **Direkt-Abgleich:** gleicht deine Geräte ohne Google oder Dropbox ab (Cloud → Abgleichen über). Die App erzeugt
  12 Wörter; wer sie auf einem weiteren Gerät eingibt, hat dort dieselben Lieder und Setlisten. Änderungen kommen in
  wenigen Sekunden an, und die Geräte müssen nicht gleichzeitig an sein.
- **Wörter gut aufschreiben:** Sie sind die ganze Anmeldung. Wer sie kennt, kann die Lieder lesen; verlorene Wörter kann
  niemand wiederherstellen.
- **Verschlüsselt und ohne eigenen Server:** Die Lieder werden schon auf dem Gerät verschlüsselt (mit
  [Evolu](https://evolu.dev)) und über das kostenlose Relay von Evolu übertragen. Es ist zum Testen gedacht und kann alte
  Daten löschen, deshalb zusätzlich sichern.
- Weitere Liederbücher von deinen anderen Geräten bietet die App auf einem neuen Gerät zum Hinzufügen an.
- **Für später vorbereitet:** Anmeldung mit Name und Passwort. Sie erscheint erst, wenn ein eigener Kontoserver eingetragen
  ist ([Anleitung](docs/konto-server.md)).
- **Wieder verbinden:** Nach „Trennen …“ steht an derselben Stelle ein Knopf, der den Abgleich wieder einschaltet (außer bei
  WebDAV, dort ist erst wieder das Passwort nötig).
- **Behoben (alle Speicherorte):** Lieder, die per Abgleich dazukommen, erscheinen sofort in der Liste, auch wenn gerade
  ein anderes Lied geöffnet ist. Das Beispiellied verschwindet beim Verbinden auch aus dem Editor.

## 2.15.18 – 27.12.2026 · Live-Link auch bei lokal laufender App

- **Live-Modus:** Läuft die App nur auf dem eigenen Rechner oder im Heimnetz (z. B. `localhost`), führen QR-Code und
  Link jetzt zur öffentlichen App – so können andere auch mit mobilen Daten mitsingen. Bisher zeigte der Link auf
  `localhost` und ging nur am selben Gerät. (GitHub-Meldung 2)
- Dasselbe gilt für Abo-Links und Einladungslinks zu einem Liederbuch in Google Drive.

## 2.15.17 – 25.12.2026 · Lieder aus einer älteren Drive-Datei zurückholen

- **Lieder zurückholen:** Öffnet man eine ältere Version der Liederbuch-Datei aus Google Drive (mit „Datei öffnen …“, per
  Hineinziehen oder unter „Frühere Fassungen …“ → „Aus Datei …“), zeigt die App, welche Lieder darin anders sind als jetzt.
  Einzelne oder alle auswählen und zurückholen – auch gelöschte, und solche, die ungewollt wieder aufgetaucht sind, kommen
  in den Papierkorb.
- Vor dem Zurückholen lässt sich der Text ansehen, mit markierten Unterschieden. Was ersetzt wird, steht danach unter
  „Frühere Fassungen“. Lieder, die erst später dazukamen, bleiben unberührt.

## 2.15.16 – 25.12.2026 · Sicherer Abgleich mit früheren Fassungen

- **Frühere Fassungen:** Ersetzt der Abgleich ein Lied durch die Fassung eines anderen Geräts, bleibt die vorige auf
  diesem Gerät (bis zu 20 je Lied). Zu finden per Rechtsklick bzw. langem Drücken auf das Lied oder im Papierkorb unter
  **„Frühere Fassungen …“** – mit Text, markierten Unterschieden und „Wiederherstellen“.
- **Gleichzeitig geändert:** Haben zwei Leute dasselbe Lied geändert, gilt weiter die neuere Fassung. Die App meldet es
  jetzt, und die andere Fassung ist aufgehoben.
- **Sicherer als nur nach Uhrzeit:** Jedes Gerät merkt sich je Lied den zuletzt abgeglichenen Stand. Hat hier niemand
  etwas geändert, gewinnt die Änderung der anderen auch dann, wenn die hiesige Fassung ein späteres Datum trägt.
- Die Datei in der Cloud bleibt unverändert; Geräte mit älterer Version können weiter mitmachen.

## 2.15.15 – 25.12.2026 · Wichtig: Altes Gerät überschreibt keine neueren Lieder mehr

- **Fehler behoben:** Seit 2.15.14 stellt die App beim Start ältere Lieder mit Harp-Tabs auf die neue Schreibweise um. Dabei
  galten diese Lieder als „gerade bearbeitet“. Öffnete man das Liederbuch auf einem lange nicht benutzten Gerät, überschrieb
  dessen alte Fassung beim Abgleich die neueren Änderungen der anderen und holte gelöschte Lieder zurück.
- Das Umstellen zählt jetzt nicht mehr als Bearbeitung: Die zuletzt wirklich bearbeitete Fassung gewinnt.

## 2.15.14 – 18.12.2026 · Alte Lieder auf die neue Harp-Schreibweise umgestellt

- Beim Start stellt die App deine gespeicherten Lieder auf die ChordPro-Schreibweise um: Harp-Tabs werden von `[-4]` zu `[*-4]`, die Harp-Angabe von `{harp: C}` zu `{meta: harp C}`. Ein kurzer Hinweis sagt, wie viele Lieder umgestellt wurden.
- Nur Lieder, in denen sich etwas ändert, werden gespeichert – mit Cloud-Sync kommen sie so auch auf deine anderen Geräte. Lieder, die später noch in alter Form dazukommen (z. B. von einem Gerät mit älterer App), werden beim nächsten Start umgestellt.
- Gitarren-Tabs, Noten, `#`-Zeilen und abonnierte Liederbücher bleiben unverändert.

## 2.15.13 – 18.12.2026 · Harp-Tabs nach ChordPro-Standard

- Mundharmonika-Tabs stehen jetzt mit einem Stern in der Klammer: `[*-4]` statt `[-4]`. Nach ChordPro-Standard ist das eine *Anmerkung* und kein Akkord – andere ChordPro-Programme zeigen die Tabs so einfach über dem Text, statt sie als falsche Akkorde zu melden.
- Alles, was Tabs schreibt, nutzt die neue Form: Tabs setzen und verschieben im Akkord-Modus, Einfügen (auch von harptabs.com), Melodie als Harp-Tabs und Tabs für eine andere Harp umschreiben.
- Die Harp, für die die Tabs geschrieben sind, steht jetzt als `{meta: harp C}` im Lied – so sieht der Standard eigene Angaben vor.
- Ältere Lieder funktionieren weiter: `[-4]` und `{harp: C}` werden wie bisher gelesen. Was du änderst, bekommt die neue Schreibweise.
- Die Syntax-Übersicht zeigt die neue Schreibweise.

## 2.15.12 – 18.12.2026 · Weitere Teile einfügen

- Neuer Knopf **„Teil …“** über dem Editor (neben Strophe, Refrain, Bridge): ein Menü mit Intro, Pre-Chorus, Post-Chorus, Zwischenspiel, Solo, Outro und Ending. Ein Tipp fügt den Teil ein, der Cursor steht gleich in der leeren Zeile. Markierter Text kommt in den Teil hinein.
- **„Eigener Name …“** fügt einen Teil mit dem Namen „Teil“ ein; der Name ist markiert, du tippst einfach drüber.
- Im Text steht dafür `{start_of_part: Pre-Chorus}` … `{end_of_part}` – ChordPro-Standard.

## 2.15.11 – 16.12.2026 · Ursprünglicher Capo bleibt erhalten

- Verschiebt die Capo-Hilfe oder die Harp-Hilfe den Capo, merkt sich das Lied den ursprünglichen Capo. Er steht im Capo-Knopf und oben über der Vorschau, z. B. „ohne Capo · ursprünglich Capo 2“.
- In der Capo-Hilfe steht der ursprüngliche Capo immer zur Wahl (markiert mit „Original“) – ein Tipp, und das Lied ist wieder wie vorher.
- Im Liedtext steht dafür die Zeile `{meta: capo_original 2}`; sie verschwindet von selbst, sobald man wieder beim ursprünglichen Capo ist.

## 2.15.10 – 16.12.2026 · Capo-Hilfe übersichtlicher

- Der Capo-Knopf öffnet jetzt direkt die Capo-Hilfe – in der Liedinfo und oben über der Vorschau („Capo 2“), genau wie bei der Harp.
- Die Capo-Hilfe ist neu aufgebaut: oben „So spielst du jetzt“ mit Capo, klingender Tonart und deinen Griffen, darunter nur die Lagen, die einfacher sind (die beste als „Empfohlen“). Griffe mit Barré sind farbig markiert, weitere Lagen sind eingeklappt.
- „Capo nur eintragen“ in der Capo-Hilfe setzt den Capo, ohne die Griffe zu ändern – z. B. wenn ein Lied schon für Capo geschrieben ist.
- Harp-Hilfe: Neue Möglichkeit „Capo verschieben“. Spielst du auf einer anderen Mundharmonika, bleiben Tabs und Griffe gleich und nur der Capo wandert mit – z. B. von Capo 2 auf ohne Capo.
- Beim Transponieren erscheint kein „Original“-Knopf mehr neben der Tonart. Zurück zur Originaltonart geht weiter mit Rechtsklick auf die Vorschau → „Originaltonart“ oder mit den Pfeilen.

## 2.15.9 – 16.12.2026 · Akkorde genau über ihren Harp-Tabs

- Bei **„Harp-Tabs in eigener Zeile“** stehen Akkorde jetzt auch dann genau über ihrem Tab, wenn Akkorde
  und Tabs **ohne Leerzeichen** hintereinander stehen, etwa `[4][-4][G][5][-5][C][6]`: Bisher landete das
  alles in einer Spalte – G und C standen beide über der 4. Jetzt bildet jeder Tab eine eigene Stelle, ein
  Akkord gehört zum Tab direkt danach (G über 5, C über 6).
- Ebenso über Liedtext (`[4][-4]Wort`) und beim Teilen als Text.

## 2.15.8 – 16.12.2026 · Akkorde schneller setzen

- **Vorschläge aus der Tonart:** Die Akkord-Auswahl (Antippen im Lied) zeigt neben den Akkorden des Liedes
  gestrichelt die üblichen Akkorde seiner Tonart – bei G etwa D, Em, Am, Bm. Auch in einem neuen Lied ohne
  Akkorde gibt es so gleich etwas zum Antippen.
- **Akkord aus Tasten:** „anderer Akkord …“ zeigt Tasten für Grundton (C … B, ♯/♭) und Art (Dur, m, 7, m7,
  maj7, sus4, sus2, add9, dim, 6) – zwei Tipps statt tippen.
- **Akkorde wie Strophe 1:** Hat eine Strophe noch keine Akkorde, übernimmt ein Tipp die der vorigen Strophe
  (bzw. des vorigen Refrains) – Zeile für Zeile an dieselbe Silbe, passend zur Melodie. Mit „Rückgängig“.
- **Akkord-Leiste im Texteditor:** über dem Text die Akkorde des Liedes und Vorschläge; ein Tipp fügt `[G]`
  an der Schreibmarke ein – keine Klammern mehr tippen.
- Silbentrennung genauer: stummes englisches „-ed“ („lived“) zählt nicht als eigene Silbe (auch beim
  Zusammenführen zweier Fassungen).

## 2.15.7 – 11.12.2026 · Spanisch, Französisch, Italienisch

- **Drei neue Sprachen:** Español, Français und Italiano – die ganze App mit allen Dialogen, Meldungen und
  Hilfetexten. Auswahl unter Einstellungen → App → Sprache; steht der Browser auf eine dieser Sprachen,
  erscheint sie automatisch.
- Was die App neu ins Lied schreibt (z. B. „Estrofa 1“, „Couplet 1“, „Strofa 1“), das Beispiellied und die
  Notennamen im Noten-Modus (negra, noire, semiminima) passen sich ebenfalls an.
- **Die App wird dadurch nicht größer:** Nur Deutsch steckt fest im Programm; jede andere Sprache wird beim
  Start nachgeladen und für den Offline-Betrieb gespeichert. Das Startpaket ist sogar etwas kleiner als vorher.
- Mengen richten sich nach den Regeln der jeweiligen Sprache (im Französischen „0 chanson“).
- Die Datenschutzerklärung gibt es weiterhin auf Deutsch und Englisch.

## 2.15.6 – 11.12.2026 · Eigene Griffe mit {define:}

- **{define:}** im Liedtext legt einen **eigenen Griff fürs Griffbild** fest – etwa
  `{define: G base-fret 1 frets 3 x 0 0 3 3}` für das G mit gedämpfter A-Saite. Er ersetzt den Griff,
  den die App sonst selbst berechnet. Auch die ältere Schreibweise `{define: G 1 3 x 0 0 3 3}` und
  `{chord: …}` gehen; Fingerangaben werden überlesen.
- Sechs Werte gelten für die Gitarre, vier für die Ukulele. Wird transponiert, heißt der Akkord anders –
  dann zeigt das Griffbild wieder den berechneten Griff.
- Steht auch in der Übersicht „?“ über dem Editor.

## 2.15.5 – 11.12.2026 · Mehr im Lied-Menü und bei der Auswahl

- **Rechtsklick bzw. langes Drücken auf ein Lied:** neu **„In anderes Liederbuch“** – das Lied mit einem
  Tipp in ein anderes eigenes oder gemeinsames Liederbuch kopieren.
- **Mehrere Lieder ausgewählt → Aktionen:** neu **„Drucken / PDF“** (alle ausgewählten in die Druckvorschau)
  und **„Teilen“**: über das Teilen-Menü des Geräts (WhatsApp, Mail …), als ChordPro-Dateien (ZIP) oder alle
  zusammen als Text kopieren – jeweils in der gespeicherten Tonart.

## 2.15.4 – 11.12.2026 · Datenschutzerklärung auf Englisch

- **Englische Datenschutzerklärung** (`privacy.html`): vollständige Übersetzung der deutschen Fassung, mit
  Verweis auf sie („im Zweifel gilt die deutsche Fassung“). Beide Seiten verlinken aufeinander.
- Auf Englisch führen „Privacy“ in den Einstellungen, im Liederbücher-Dialog und im Live-Modus direkt zur
  englischen Seite.
- Der Standardname des ersten Liederbuchs („Mein Liederbuch“ bzw. „My songbook“) gilt in jeder Sprache als
  nicht gewählt – Geräte mit unterschiedlicher Sprache benennen das Buch in Google Drive nicht versehentlich um.

## 2.15.3 – 11.12.2026 · Mehrsprachigkeit, Stufe 4: Englisch vollständig

- **Die App ist jetzt vollständig auf Englisch.** Neu übersetzt: der Liedkopf in Vorschau und Druck
  („Key: G · 3/4 time“, „Capo on fret 2“, „▶ Listen“), das Inhaltsverzeichnis, das Deckblatt, die
  Schnellwahl über der Druckvorschau, die Refrain-Stile in den Einstellungen und die Notennamen im Noten-Modus
  (F♯, B statt Fis, H).
- **Was die App neu ins Lied schreibt, steht in deiner Sprache:** die Knöpfe „Verse“, „Chorus“ und „Note“
  über dem Editor, die Vorlage „Neues Lied“, das Beispiellied und das Noten-Gerüst. Bestehende Lieder
  bleiben unverändert – „Strophe 1“ in einem gespeicherten Lied ist Liedtext.
- **Fehlermeldungen** von Google Drive, Dropbox, WebDAV, Abo, ZIP-Sicherung und MusicXML gibt es jetzt
  ebenfalls auf Englisch.
- Der Hinweis „Englisch ist noch im Aufbau“ unter Einstellungen → Sprache ist weg.
- Auf Deutsch ändert sich nichts; das unveränderte Beispiellied wird weiterhin erkannt, auch nach einem
  Sprachwechsel.

## 2.15.2 – 11.12.2026 · Mehrsprachigkeit, Stufe 3: Meldungen auf Englisch

- **Auf Englisch sind jetzt auch alle Texte übersetzt, die erst beim Bedienen entstehen:** Hinweise und
  Fehlermeldungen unten am Rand, Rückfragen („… löschen?“), Rechtsklick- und ⋯-Menüs, Statuszeilen
  (Abgleich, Abo, Live-Modus, Druck „3 Lieder, 4 Seiten“), Setlisten, Papierkorb, Akkord- und Noten-Modus,
  Harp- und Capo-Hilfe, die Installationsanleitung und die Tastenkürzel-Übersicht.
- Mengen heißen richtig „1 song“ bzw. „3 songs“; Datum und Uhrzeit erscheinen im Format der gewählten Sprache.
- Noch deutsch: die Liedinhalte (z. B. „Strophe 1“, „Refrain“, Inhaltsverzeichnis im Druck) und einzelne
  Fehlermeldungen von Google, Dropbox und WebDAV – das ist die nächste Stufe.
- Auf Deutsch ändert sich nichts.

## 2.15.1 – 11.12.2026 · Mehrsprachigkeit, Stufe 2: Dialoge auf Englisch

- **Auf Englisch sind jetzt auch alle Dialoge und Bereiche übersetzt:** Editor und Liedinfo, Vorschau,
  Einfügen, Noten, Foto/PDF, Drucken, Einstellungen, Liederbücher & Cloud, Mit anderen teilen, Live-Modus,
  Abo und Veröffentlichen, Papierkorb, Lied teilen, Capo- und Harp-Hilfe, die ChordPro-Übersicht, das
  Lesezeichen „Ins Liederbuch“, der Spielmodus und die Druckansicht – Überschriften, Beschriftungen,
  Knöpfe, Hinweise und Tooltips.
- Noch deutsch sind einige Meldungen, die erst beim Bedienen entstehen (z. B. „1 von 1 ausgewählt“),
  und die Liedinhalte wie „Strophe“ und „Refrain“ – sie kommen als Nächstes.
- Auf Deutsch ändert sich nichts.

## 2.15.0 – 11.12.2026 · Mehrsprachigkeit, Stufe 1: Englisch

- **Die App spricht jetzt auch Englisch** – zuerst Kopfleiste, Menü ⋯, Liederliste (Suche, Sortierung,
  „Was kann ich spielen?“, Mehrfachauswahl), „So geht's los“, die Handy-Reiter und Einstellungen → App.
  Die übrigen Dialoge folgen Schritt für Schritt und sind bis dahin noch deutsch.
- **Sprache folgt dem Browser:** Ist er deutsch eingestellt, bleibt alles wie gewohnt; bei anderen Sprachen
  erscheint Englisch.
- **Umstellen unter Einstellungen → App → Sprache** (Automatisch, Deutsch, English). Die App lädt dabei kurz neu,
  das offene Lied wird vorher gespeichert.

## 2.14.13 – 10.12.2026 · Hinweise vor den Dialogen

- **Hinweise und Fehlermeldungen erscheinen jetzt vorn**, auch wenn ein Dialog offen ist (Einstellungen,
  Liederbücher, Cloud …) – bisher lagen sie dahinter und waren nicht zu lesen. Knöpfe in der Meldung
  (z. B. „Rückgängig“) lassen sich auch dort antippen.
- Schließt man den Dialog, bleibt die Meldung noch stehen, bis sie von selbst verschwindet.

## 2.14.12 – 10.12.2026 · Selbst in Google Drive suchen

- Unter **Liederbücher → Hinzufügen → Aus meinem Google Drive** gibt es jetzt **„Selbst in Google Drive
  suchen …“**: Die Google-Dateiauswahl zeigt die **eigene Ablage** zum Durchklicken (Ordner öffnen),
  dazu „Für mich freigegeben“, „Suchen“ und geteilte Ablagen.
- So lassen sich auch Liederbuch-Dateien hinzufügen, die die App nicht von selbst findet – etwa weil sie
  von Hand hochgeladen, kopiert oder in einen Ordner verschoben wurden. Eigene Dateien werden eigene
  Liederbücher, fremde gemeinsame (ohne Schreibrecht: nur lesen).
- Wählt man eine andere Datei (z. B. eine Sicherung), sagt die App, dass das keine Liederbuch-Datei ist.

## 2.14.11 – 10.12.2026 · „In Google Drive zeigen“ ohne Vorschau

- **In Google Drive zeigen** öffnete trotz 2.14.10 oft noch die Vorschau der Datei: Google nennt der App
  den Ordner meist nicht (sie darf nur ihre eigenen Dateien sehen). Jetzt öffnet der Knopf in diesem Fall
  die **Drive-Suche nach dem Liederbuch** – dort steht die Datei in der Liste und lässt sich mit Rechtsklick
  (am Handy ⋮) → *Verschieben* in den Ordner der Gruppe legen. Die Vorschau kommt nicht mehr.

## 2.14.10 – 10.12.2026 · „In Google Drive zeigen“ öffnet den Ordner

- **In Google Drive zeigen** (Cloud → *Mit anderen teilen*) öffnet jetzt den **Ordner**, in dem das
  Liederbuch liegt, statt nur die Vorschau der Datei. Ein Hinweis sagt, wie die Datei heißt und wie man sie
  in den Ordner der Gruppe verschiebt (Rechtsklick bzw. am Handy ⋮ → *Verschieben*).
- Die Meldung beim Kopieren des Einladungslinks sagt jetzt richtig, dass der Link für alle mit Zugriff
  funktioniert – auch für alle, die über den Ordner Zugriff haben.

## 2.14.9 – 10.12.2026 · Liederbuch im geteilten Ordner (z. B. Pfadfinder-Drive)

- Ein Liederbuch kann jetzt in einer **geteilten Ablage (Shared Drive)** oder einem **geteilten Ordner**
  liegen: Wer dort bearbeiten darf, darf auch das Liederbuch bearbeiten – ohne eigene Einladung.
- **So geht's:** Cloud → *Mit anderen teilen* → **In Google Drive zeigen** und die Datei dort in den Ordner
  der Gruppe verschieben. Ein Tipp unter *Mitglieder* weist darauf hin. Dann *Link kopieren* und in die
  Gruppe schicken – der Link öffnet das Buch für alle mit Zugriff, auch über den Ordner.
- Ohne Link: *Geteiltes Liederbuch öffnen …* – die Google-Auswahl hat drei Reiter: *Für mich freigegeben*
  (mit geteilten Ordnern zum Hineinklicken), *Suchen* und *Geteilte Ablagen*.
- Verschiebst du ein eigenes Liederbuch in eine geteilte Ablage, merkt sich die App die Datei fest – auch
  nach Abmelden und neu Anmelden entsteht keine zweite Datei.
- Leute ohne Zugriff auf den Ordner lassen sich weiter per E-Mail einladen (z. B. nur zum Lesen). Das darf
  jeder, der im Ordner bearbeiten und teilen darf – und er kann diese Einladungen auch wieder entfernen.
  Erlaubt der Ordner Bearbeitern das Teilen nicht, sagt die App das; verbietet die Ablage Leute von außen,
  ebenfalls (statt Googles englischer Fehlermeldung).
- Unter *Mitglieder* stehen alle, die über den Ordner Zugriff haben, zusammengefasst in einer
  aufklappbaren Zeile („12 Personen über die geteilte Ablage“) – auch bei über 100 Mitgliedern vollständig.
  Ihre Rechte ändert man am Ordner in Google Drive (Knopf *Ordner in Google Drive öffnen*), nicht in der App.
- Der Menüpunkt *Einladung öffnen …* heißt jetzt *Geteiltes Liederbuch öffnen …*.

## 2.14.8 – 08.12.2026 · Flüssiges Auto-Scrollen

- Das **automatische Scrollen im Spielmodus läuft flüssig** statt ruckelig: Bei langsamem Tempo sprang
  die Seite bisher in unregelmäßigen Abständen um ganze Pixel. Jetzt bewegt sie sich in jedem Bild ein
  kleines Stück weiter (feiner als ein Pixel, von der Grafikkarte gerechnet).
- Weniger Arbeit pro Bild: Liedlänge und Ende werden nur noch zweimal pro Sekunde gemessen statt in jedem
  Bild – das schont den Akku und verhindert ausgelassene Bilder bei langen Liedern.

## 2.14.7 – 08.12.2026 · Erscheinungsjahr

- **Jahr** in der Liedinfo unter „Erweitert“: das Jahr, in dem das Lied erschienen ist (z. B. 1972, auch „um 1880“).
  Es steht im Liedkopf hinter dem Interpreten – „John Denver (1971)“ – in Vorschau, Spielmodus und Druck.
- **Liste nach Jahr sortieren:** neue Sortierung „Jahr“ (sobald ein Lied ein Jahr hat), älteste zuerst und nach
  Jahrzehnten gegliedert („1970er“); das Jahr steht dann an jedem Lied.
- Gespeichert wird es als ChordPro-Standard `{year: 1972}` – andere ChordPro-Programme lesen es mit.

## 2.14.6 – 08.12.2026 · Kein Sprung mehr auf Googles Fehlerseite

- 2.14.5 schickte beim Öffnen zu Google, auch wenn die Adresse der App dort nicht als Weiterleitung
  eingetragen ist – dann zeigte Google „Fehler 400: redirect_uri_mismatch“, und zwar bei jedem Öffnen.
  Jetzt erneuert die App die Anmeldung nur noch von selbst, wenn die Weiterleitung nachweislich klappt.
- Neu unter **Cloud → Google-Einrichtung**: **„Weiterleitung testen“**. Klappt der Test, erneuert die App
  abgelaufene Anmeldungen auf diesem Gerät ab dann von selbst.
- Bleibt ein automatischer Versuch ohne Rückkehr, versucht die App es nicht wieder und sagt Bescheid;
  bis dahin wie früher: auf ☁ tippen.

## 2.14.5 – 07.12.2026 · Google-Abgleich ohne Tipp auf ☁

- Die App **gleicht mit Google Drive ab, ohne dass man erst auf ☁ tippen muss**: Ist die Anmeldung
  abgelaufen (Google erlaubt reinen Web-Apps nur eine Stunde), erneuert die App sie beim Öffnen und beim
  Zurückkehren in die App selbst – mit einem kurzen Sprung zu Google und zurück, ohne Rückfrage.
- Das passiert nicht mitten im Tippen, in einem offenen Dialog oder im Spielmodus und höchstens alle
  10 Minuten. Geht es nicht (offline, bei Google abgemeldet), bleibt es beim Tipp auf ☁ wie bisher.

## 2.14.4 – 07.12.2026 · Wischen im Spielmodus

- Im **Spielmodus** wechselt **waagerechtes Wischen** jetzt auch einspaltig das Lied: nach links zum
  nächsten, nach rechts zum vorigen – so wie zweispaltig, wo Wischen blättert und nach der letzten
  Seite zum nächsten Lied führt. Senkrecht scrollen geht wie gewohnt.

## 2.14.3 – 07.12.2026 · Gründliche Suche mit Enter

- Findet die Suche nichts oder nur Ähnliches, sucht **Enter** (oder „🔍 Gründlicher suchen“ unter der
  Liste) **gründlich**: mehr Tippfehler je Wort, Vergleich **nach Klang** („Bohemmien Rapsodie Kween“ findet
  *Bohemian Rhapsody*, „Ameising Gräis“ *Amazing Grace*), im **ganzen Liedtext**, auch ohne Leerzeichen
  („westvirginia“). Bei drei und mehr Suchwörtern darf eines ganz falsch sein.
- Die besten Treffer stehen oben unter „Gründlich gesucht – meintest du …?“; das nächste Enter öffnet
  den ersten. Bei sehr vielen Liedern kann die gründliche Suche beim ersten Mal ein, zwei Sekunden dauern.
- Werden genaue Treffer gefunden, öffnet Enter wie bisher sofort das erste Lied.

## 2.14.2 – 07.12.2026 · Suche verzeiht Tippfehler

- Die **Suche findet Lieder auch, wenn sie falsch geschrieben sind**: „Amazng Grase“ findet
  *Amazing Grace*, „Bohemien Rapsody“ *Bohemian Rhapsody*, „Leonhard Coen“ die Lieder von Leonard Cohen.
  Gesucht wird in Titel, Interpret, Tags und der ersten Liedzeile.
- Solche Treffer stehen in der Liste unter **„Ähnlich geschrieben“** – nur, wenn die genaue Suche
  bei Titel, Interpret und Tags nichts findet. Kurze Wörter (bis 3 Buchstaben) müssen stimmen.
- Gilt auch in der Gesamtansicht aller Liederbücher und beim Hinzufügen zu einer Setliste.

## 2.14.1 – 07.12.2026 · Lesezeichen öffnet die installierte App

- Das Lesezeichen **„Ins Liederbuch“** kann am PC (Chrome, Edge) jetzt die **installierte App**
  öffnen statt eines neuen Browser-Tabs: im Dialog „Direkt von Ultimate Guitar …“ das Häkchen
  „In der installierten App öffnen“ setzen und den Knopf neu in die Lesezeichenleiste ziehen.
  Beim ersten Klick fragt der Browser einmal nach („Immer erlauben“ ankreuzen).
- Ist das App-Fenster schon offen, kommt das Lied dort an – es öffnet sich kein zweites Fenster.
  Auch Klicks auf das App-Symbol holen jetzt das offene Fenster nach vorn.
- Das Häkchen ist schon gesetzt, wenn die App auf diesem PC installiert ist (sie muss dafür einmal
  als App gelaufen sein).

## 2.14.0 – 07.12.2026 · Alle Liederbücher auf einen Blick

- **Neu: „Alle Liederbücher“** ganz oben in der Liederbuch-Auswahl (sobald es mehr als ein Liederbuch gibt).
  Die Liste zeigt dann die Lieder aus allen Liederbüchern zusammen – eigene, gemeinsame und abonnierte –,
  nach Liederbuch gegliedert, mit dem Buchnamen als Überschrift. Andere Sortierungen gehen auch; dann steht
  der Buchname am Lied.
- **Suchen in allen Liederbüchern:** Das Suchfeld findet wie gewohnt Titel, Interpret, Tags, Liedtext,
  Anfangsbuchstaben, Nummern und „Tonart G“ – jetzt über alle Bücher. Am Treffer steht, aus welchem Buch er
  kommt.
- Die Gesamtansicht ist zum **Ansehen, Spielen und Drucken**. Bearbeiten geht im eigenen Buch: oben in der
  Leiste **„In ‚Band' öffnen“** (oder per Rechtsklick bzw. lang drücken) wechselt ins Buch des Liedes und
  öffnet es dort. Lieder lassen sich von hier auch in „Mein Liederbuch“ kopieren (einzeln oder mit
  Mehrfachauswahl in jedes eigene Buch).
- Transposition und Notiz, die du hier änderst, gelten im Buch des Liedes. Setlisten und Abgleich gehören
  zu den einzelnen Büchern und stehen in der Gesamtansicht nicht zur Verfügung; gezeigt wird der Stand,
  den jedes Buch auf diesem Gerät zuletzt hatte.

## 2.13.4 – 06.12.2026 · Notenbild: Liedtext unter den Noten

- Steht unter der Melodie Text, gehört er jetzt auch zu den Noten: Jede Silbe kommt unter ihre Note
  (Liedtextzeile in den Noten), getrennte Silben bleiben verbunden („a-ris-ing“), übergebundene Noten werden
  übersprungen. Mehrere Strophen unter den Noten werden mehrere Textzeilen.
- Taktart aus zwei Ziffern übereinander (z. B. 4/4) und unvollständig erkannte Vorzeichen werden nicht mehr
  als Noten am Zeilenanfang gelesen.

## 2.13.3 – 05.12.2026 · Rückgängig und Wiederholen

- **Rückgängig ↶ und Wiederholen ↷** als Knöpfe über dem Editor (neben der Diskette), dazu **Strg+Z** und
  **Strg+Y** bzw. **Strg+Umschalt+Z**. Das gilt für alle Änderungen am Liedtext – Getipptes, Akkorde und
  Harp-Tabs aus dem Akkord-Modus, Liedinfo (Titel, Capo …), Bausteine, Capo- und Harp-Hilfe –, auch am Handy.
- Getipptes am Stück ist ein Schritt, jede Änderung per Knopf ein eigener. Nach dem Zurücknehmen ist die
  wiederhergestellte Stelle markiert.
- ↷ erscheint erst, wenn es etwas wiederherzustellen gibt – so bleibt mehr Platz (am Handy sind die Pfeile zudem schmal).
- Der Verlauf gilt je Lied, solange die App offen ist – auch nach dem Wechsel zu einem anderen Lied und zurück.
- In anderen Feldern (Suche, Titel …) macht Strg+Z wie gewohnt nur dort etwas rückgängig.

## 2.13.2 – 04.12.2026 · Intros für Gitarre und Mundharmonika

- **Zwei Zeilen auch ohne Text:** Ist „Harp-Tabs in eigener Zeile“ eingestellt, stehen jetzt auch in Zeilen ohne
  Liedtext – etwa einem Intro wie `[G][4] [-4] [5] [C][-5]` – die Akkorde oben und die Harp-Tabs darunter, was an
  derselben Stelle steht, genau untereinander. Vorher lief dort alles in einer Reihe. Gilt für Vorschau,
  Spielmodus, Druck und „Lied teilen als Text“.
- **Einfügen:** Eine Akkordzeile und eine Harp-Zeile ohne Text darunter werden eine solche Zeile, Akkord und Ton
  an derselben Stelle (vorher zwei getrennte Zeilen, die Zuordnung ging verloren).
- **Akkord-Modus in Zeilen ohne Text:** Ein Tipp gilt genau der angetippten Stelle (sprang vorher ans Zeilenende);
  in die leere Akkord-Reihe über einem Tab tippen setzt dort einen Akkord. Die Auswahl zeigt „Stelle 3 von 8 ·
  über Harp -5“ statt „vor „|““.
- **◀ ▶ überschreiben nichts mehr:** Trifft ein Akkord bzw. Harp-Tab beim Verschieben auf einen derselben Art,
  tauschen beide die Plätze – vorher verschwand der andere. In Zeilen ohne Text entsteht am Rand eine neue Stelle.

## 2.13.1 – 04.12.2026 · Notenbild: einstimmige Lieder nicht mehr als mehrstimmig

- Ein dunkler Rand am Bildrand (z. B. bei Bildschirmfotos) verband alle Notenzeilen – einstimmige Lieder wurden
  so als mehrstimmiger Satz gelesen. Der äußerste Bildrand zählt jetzt nicht mehr.
- Taktart-Ziffern (z. B. 2/4), die beim Lesen in Stücke zerfallen, werden wieder als Taktart erkannt statt als Note.
- Kleine Bilder (z. B. Bildschirmfotos) werden vor dem Lesen stärker vergrößert: Noten mit Hals nach unten, Fähnchen
  und Taktart werden so zuverlässig erkannt statt als Pause oder gar nicht.
- Reste von Notenlinien neben einem Notenkopf gelten nicht mehr als Punkt (falsch punktierte Noten).

## 2.13.0 – 04.12.2026 · Akkord-Modus: verschieben, ziehen und Text ändern

- **Akkorde und Harp-Tabs anfassen:** Ein angeklickter Akkord bzw. Tab lässt sich mit **◀ ▶** (am PC auch
  mit ← →) Buchstabe für Buchstabe verschieben. **Entf** löscht ihn.
- **Ziehen:** Akkorde und Harp-Tabs mit der Maus oder dem Finger an eine andere Stelle ziehen, auch in eine
  andere Zeile. Ein roter Strich zeigt, wo sie landen.
- **Text ändern, ohne in den Editor zu wechseln:** In der Auswahl oben **✎ Text** (am PC auch Doppelklick auf
  den Text) – die Zeile erscheint in einem Feld, das angetippte Wort ist schon markiert. Akkorde und Tabs
  bleiben an ihren Buchstaben: Aus „Oh my [C]darling“ wird mit „Oh my dear darling“ „Oh my dear [C]darling“.
- Dort auch **＋ neue Zeile darunter** und **Zeile löschen**; alles lässt sich mit „Rückgängig“ zurücknehmen.
- Die Auswahl hat jetzt oben eine eigene Zeile mit **Akkord | Harp | ✎ Text** und ✕, damit „Akkord vor …“
  nicht mehr abgeschnitten wird. Der rote Strich steht jetzt immer vor der richtigen Silbe.

## 2.12.1 – 04.12.2026 · Zusammenführen: Akkorde und Tabs auf der richtigen Silbe

- Kopierte Lieder haben Akkorde und Tabs oft eine Spalte neben der Silbe („c[C]avern“). Beim Zusammenführen
  rasten sie jetzt auf den Anfang der Silbe ein: Ein Akkord über einem Buchstaben gehört zu dessen Silbe, über
  einem Leerzeichen zum nächsten Wort. Harp-Tabs bekommen der Reihe nach je eine eigene Silbe.
- Dadurch stimmen auch die ergänzten Strophen besser, weil die Vorlage sauber ist.
- Silbentrennung genauer: „can-yon“ statt „ca-nyon“, „with-out“, „ma-chen“.

## 2.12.0 – 04.12.2026 · Akkorde und Harp-Tabs aus zwei Fassungen zusammenführen

- **Zwei Fassungen, ein Lied:** Im Einfügen-Dialog gibt es (mit Mundharmonika) **＋ Fassung mit Harp-Tabs dazu …**.
  Oben das Lied mit Gitarren-Akkorden einfügen (z. B. von Ultimate Guitar), unten dasselbe Lied mit Harp-Tabs
  (z. B. von harptabs.com). Die App legt beides zu einem Lied zusammen: Akkorde und Tabs stehen über denselben
  Silben. Welche Fassung die Akkorde und welche die Tabs hat, erkennt sie selbst.
- **Mehr Strophen in einer Fassung:** Fehlen in einer Strophe die Tabs oder Akkorde (weil die andere Fassung
  sie nicht hat oder nur den Text zeigt), ergänzt die App sie nach dem Schema einer passenden Strophe – gleiche
  Zeile, gleiche Silbe. Unter dem Text steht, welche Strophen so ergänzt wurden.
- Ein Intro oder Solo, das nur in der Harp-Fassung steht, kommt an seiner Stelle mit ins Lied; Angaben wie
  Capo, Tonart oder `{harp: C}` werden aus beiden übernommen.

## 2.11.11 – 01.12.2026 · Bedienung der neuen Funktionen verbessert

- **Noten am Handy ändern:** In *Bearbeiten → Akkorde* waren die Noten bisher ausgeblendet – jetzt stehen sie
  dort und lassen sich antippen und ändern wie am PC.
- **Noten leichter treffen:** Knapp neben die Note tippen reicht, es zählt die nächstgelegene.
- Der Knopf **[A] Akkorde** über der Vorschau ist jetzt immer beschriftet und bleibt gedrückt auch mit der Maus
  darüber gut lesbar.
- **Ohne Mundharmonika** zeigt die Auswahl beim Antippen keinen Umschalter „Akkord | Harp“ mehr.
- **Lied als Foto oder PDF** ist leichter zu finden: eigener Knopf **Foto oder PDF …** im Einfügen-Dialog, im
  Menü ⋯ und in „So geht's los“. Daneben steht genauso groß **Direkt von Ultimate Guitar …** (Expertenmodus).
- **Setlisten:** Der Name steht wieder lesbar über die ganze Breite, Datum und 📌 darunter.
- **Editor:** Die Bausteine brechen in eine zweite Zeile um, statt abgeschnitten zu werden („Hinweis“ und „?“
  waren am Laptop nicht zu sehen).
- **Noten ändern:** Die Leiste nennt die Note jetzt ausgeschrieben, z. B. „H – halbe Note“ oder „Viertelpause“.

## 2.11.10 – 01.12.2026 · Harp-Tabs und Akkorde über den Noten antippen

- Im Akkord-Modus lassen sich jetzt auch **Harp-Tabs** setzen, ändern und entfernen: Umschalter „Akkord | Harp“
  in der Auswahl, Kanäle 1–10 blasen oder ziehen, Bending, Töne des Liedes, eigener Ton.
- In der Noten-Leiste gibt es **Akkord darüber**: Akkord über einer Note setzen, ändern oder entfernen.

## 2.11.9 – 01.12.2026 · Noten prüfen: Stimmen wählen

- Bei mehrstimmigen Sätzen lässt sich in „Noten prüfen“ unter **Stimmen** jede Stimme wählen – auch mehrere
  zugleich. Mehrere kommen als mehrstimmige Noten ins Lied (übereinander gezeichnet und gespielt).
- Violin-, Alt- und Bassschlüssel werden erkannt, sodass auch tiefere Stimmen die richtigen Töne bekommen;
  der Schlüssel je Stimme lässt sich ändern.
- Mehrere Stimmen: Zusammengehörige Takte stehen untereinander – alle Stimmen eines Systems bekommen dieselben
  Taktstriche, ein durch Lesefehler zu kurzer Takt wird mit einer unsichtbaren Pause aufgefüllt. Taktart-Ziffern
  in den unteren Stimmen werden nicht mehr als Noten gelesen.

## 2.11.8 – 01.12.2026 · Taktstriche antippen

- Im Akkord-Modus lassen sich jetzt auch Taktstriche in den Noten antippen (knapp daneben reicht): löschen,
  die Art ändern (einfach, doppelt, Schluss) oder eine Note dahinter einfügen.
- Wiederholungen eintragen: Wiederholung Anfang, Ende, Ende + Anfang sowie die Klammern für den 1. und
  2. Durchgang.

## 2.11.7 – 01.12.2026 · Noten antippen und ändern

- Im Akkord-Modus (PC: Knopf „Akkorde“, Handy: Bearbeiten → Akkorde) lassen sich jetzt auch Noten ändern:
  Note antippen, dann höher/tiefer, Länge, Punkt, Vorzeichen, Pause, Note oder Taktstrich danach, löschen –
  wie bei „Noten prüfen“ nach dem Bild-Import. Die Änderung steht sofort im Notentext des Liedes.
- Am PC auch per Taste (↑ ↓ ← →, 1 2 4 8 6, ., #, B, N, P, +, |, Entf).

## 2.11.6 – 01.12.2026 · Noten prüfen, Notenblätter als Foto

- Neu: **Noten prüfen**. Nach dem Lesen eines Notenblatts zeigt die App das Bild mit den erkannten
  Notenzeilen und Noten. Schlüssel antippen wählt, welche Zeilen die Melodie sind; eine Note antippen und
  höher, tiefer, länger, kürzer, punktiert, mit Vorzeichen, als Pause, gelöscht oder ergänzt – auch per Taste.
  Die Noten darunter ändern sich sofort mit.
- Fotos von Notenblättern: Kontrast passt sich dem Licht an, schräge und gewölbte Notenzeilen werden
  gefunden, kleine Bilder vorher vergrößert.
- Mehrstimmige Sätze (z. B. Streichquartett): Zusammengehörige Notenzeilen werden erkannt, die oberste
  Stimme ist die Melodie.
- Genauer: Halbe Noten, Vorzeichen der Tonart, Taktart-Ziffern, Viertelpausen, Hälse nach oben und unten.

## 2.11.5 – 01.12.2026 · Bild/PDF: Melodie aus Notenblättern

- Bei Notenblättern liest die App jetzt auch die Noten selbst und legt sie als Notenabschnitt „Melodie
  (erkannt, bitte prüfen)“ ins Lied, mit Akkorden über den Noten. Vorschau zeigt und spielt sie.
- Erkannt werden Tonhöhe, Viertel, Achtel, Sechzehntel, Halbe, Ganze, Punkte, Pausen, Taktstriche, Vorzeichen
  und die Tonart; die Taktart wird geschätzt. Bei einfachen, sauber gedruckten Melodien (z. B. „Bella Ciao“)
  stimmt das meiste, bei dichten oder blassen Scans ist es ein Gerüst zum Korrigieren.
- Eine Unterzeile mit Strich unter dem Titel („(e/H7/a) - UK“) wird nicht mehr als „Interpret – Titel“ gelesen.
- Fließtext unter den Noten gilt nicht mehr als Notensystem.

## 2.11.4 – 30.11.2026 · Bild/PDF: Notenblätter

- Eingescannte Notenblätter (Noten mit Akkorden darüber und Silbentext darunter) werden lesbar: Die App
  erkennt die Notenlinien und liest die Akkorde über jeder Notenzeile einzeln. Vorher fehlten dort fast alle
  Akkorde (z. B. 3 von 29 bei „Country Roads“, jetzt gut 25).
- Silben werden zu Wörtern („Al - most hea - ven“ → „Almost heaven“), Haltestriche fallen weg.
- Stehen mehrere Strophen unter den Noten, kommen sie nacheinander, jede mit ihren Akkorden; „Refrain:“ steht
  in einer eigenen Zeile.

## 2.11.3 – 30.11.2026 · Bild/PDF: an einem echten Liederbuch erprobt

- PDFs, deren Leerzeichen als „!“ oder „%“ ankamen („Well!I!don’t“), werden jetzt richtig gelesen (oft bei
  PDFs aus Word oder Pages am Mac).
- Eine Kopfzeile „Titel – Interpret“ ergibt Titel und Interpret in der richtigen Reihenfolge; weiche
  Trennstriche verschwinden.
- Titel und Interpret werden auch erkannt, wenn darunter „No Capo“, „(Capo 2)“ oder „Intro: …“ steht oder
  der Interpret als „- Green Day“ geschrieben ist (auch beim Einfügen von Text).
- Fotos und Scans: „C“ als „Cc“ gelesen, „Am“ als „Arn“, eng stehende Akkorde zu einem Wort zusammengelesen
  („FCF“) und „I“ als „|“ – das wird jetzt gerichtet. Zeichenmüll aus Notenlinien fällt weg.
- Ergebnis beim Test mit Liederbuch-Blättern: drei von vier Akkorden landen genau über der richtigen Silbe
  (vorher drei von fünf).

## 2.11.2 – 30.11.2026 · Schneller mit vielen Liedern

- **Große Liederbücher laufen flüssiger:** Ein Lied öffnen setzt in der Liste nur noch die Markierung um, statt
  die ganze Liste neu aufzubauen. Beim Tippen im Editor bleibt die Liste stehen – neu gezeichnet wird sie nur,
  wenn sich Titel, Interpret, Tags, Nummer oder Tonart ändern.
- **Suche schneller:** Die Lieder bleiben im Speicher, der Suchtext jedes Liedes wird nur einmal vorbereitet.

## 2.11.1 – 30.11.2026 · Akkorde über Gitarren-Tabs

- **Akkorde über Tabs:** Im Tab-Abschnitt darf jetzt eine Zeile nur mit Akkorden stehen, z. B. `G       C` über
  `e|---3---0---|`. Die Akkorde erscheinen in Akkordfarbe genau in ihrer Spalte, werden mit transponiert,
  bekommen Griffbilder und verschwinden bei „Gitarren-Akkorde aus“. Der Tab selbst bleibt unverändert.
- Das gilt auch für Akkorde im Grid (`{start_of_grid}`), die jetzt ebenfalls mit transponiert werden.
- **Einfügen:** Steht beim Einfügen (z. B. aus Ultimate Guitar) eine Akkordzeile direkt über einem Tab, kommt
  sie mit in den Tab-Abschnitt, statt als eigene Zeile davor zu landen.
- Beim Teilen (transponierte ChordPro-Datei oder Text) werden die Akkorde über Tabs ebenfalls transponiert.

## 2.11.0 – 30.11.2026 · Lied aus Bild oder PDF

- **Liedblatt als Foto, Scan oder PDF übernehmen:** im Einfügen-Dialog **Aus Bild oder PDF …** (am Handy
  auch direkt mit der Kamera), die Datei ins Fenster ziehen, über *Datei öffnen …* wählen oder ein
  Bildschirmfoto mit **Strg+V** einfügen. Die App liest den Text und setzt die Akkorde über die richtigen
  Silben; das Ergebnis erscheint im Einfügen-Dialog zum Prüfen und Korrigieren, erst dann wird das Lied angelegt.
- **PDFs mit Text** (z. B. aus Ultimate Guitar, Word oder einem anderen Liederbuch-Programm) werden genau
  gelesen. **Fotos und eingescannte PDFs** laufen durch eine Texterkennung (Deutsch und Englisch) – dort
  bitte vor allem die Akkorde prüfen.
- Alles geschieht auf dem Gerät, Bild und Text gehen nicht ins Netz. Die Texterkennung wird beim ersten
  Foto geladen (gut 8 MB) und funktioniert danach auch offline.
- Mehrere Dateien auf einmal werden mehrere Lieder.
- **Zweispaltige Liedblätter** (wie in vielen Liederbüchern) werden erkannt: erst die linke Spalte von oben
  nach unten, dann die rechte. Titel und Interpret über den Spalten bleiben oben.
- Typische Lesefehler bei Akkorden auf Fotos werden gerichtet, z. B. „(“ oder „[0“ statt „C“, „am“ statt „Am“.

## 2.10.2 – 30.11.2026 · Liedinfo übersichtlicher

- **Capo-Hilfe** steht jetzt als kleines **Hilfe** direkt neben „Capo“, statt als eigene Zeile.
- **Harp** ist ein eigenes Feld neben Capo (nur bei Liedern mit Mundharmonika-Tabs): Es zeigt, auf welche
  Harp die Tabs passen, z. B. „C-Harp“, und öffnet per Tipp die Harp-Hilfe.
- Dadurch stehen Tonart, Capo, Harp, Takt, Tempo und Dauer wieder ordentlich in Reihen.
- **Harp-Hilfe:** „Meine Harps“ steht jetzt unten – oben geht es direkt von „Tabs sind für“ zu „Ich spiele auf“.

## 2.10.1 – 30.11.2026 · Ideen aus SongbookPro, Teil 2

- **Urheberrecht:** neues Feld in der Liedinfo unter „Erweitert“. Es steht klein unter dem Lied – in der Vorschau, im
  Spielmodus und im Druck.
- **Setlisten: Einträge ohne Lied** wie „Pause“ oder „Ansage“. In „Lied hinzufügen …“ den Text tippen und
  „als Eintrag ohne Lied“ wählen. Im Spielmodus erscheint er als Hinweis beim nächsten Lied.
- **Suche nach Tonart:** „Tonart G“ im Suchfeld zeigt alle Lieder in G – etwa, um Lieder für eine bestimmte
  Mundharmonika zu finden. Beim Tippen von „Ton…“ werden die vorhandenen Tonarten vorgeschlagen.
- **Druck schwarz-weiß:** neuer Haken in den Druck-Optionen (auch als 📌 Schnellwahl). Akkorde, Überschriften und Tabs
  werden schwarz gedruckt, das spart Farbe.
- **Statistik:** neue Sortierung „Oft gespielt“. An jedem Lied steht, wie oft es im Spielmodus gespielt wurde.
  Zählt pro Gerät; Hin- und Herblättern zählt nicht mehrfach.

## 2.10.0 – 30.11.2026 · Ideen aus SongbookPro

- **Nur neue Griffe zeigen:** Rechtsklick bzw. lang drücken auf ein Griffbild → „Kann ich“ – der Griff kommt zu
  deinen Griffen („Was kann ich spielen?“), sein Griffbild verschwindet. Abschaltbar unter Einstellungen →
  Anzeigen.
- **Ukulele und Linkshänder:** Griffbilder auch für Ukulele (GCEA) und gespiegelt für Linkshänder.
- **Liednummern:** Feld „Nr.“ in der Liedinfo unter „Erweitert“ (Expertenmodus) – steht vor dem Titel, in der Liste und im
  Inhaltsverzeichnis; nach Nummer sortieren, „34“ in der Suche findet das Lied. Im Druckdialog nummeriert
  „Nummerieren“ die ausgewählten Lieder der Reihe nach.
- **Link zum Anhören** (z. B. YouTube) in der Liedinfo: „▶ Anhören“ im Lied, im Druck als QR-Code.
- **🎲 Zufälliges Lied** über der Liste (aus der gefilterten Liste) und **Setliste mischen** (mit Rückgängig).
- **Suche nach Anfangsbuchstaben:** „ctf“ findet „Come Thou Fount“ – auch über die erste Liedzeile.
- **Ablauf:** Abschnitte nur einmal schreiben, Reihenfolge in der Liedinfo festlegen („S1 R S2 R B R“) –
  Vorschau und Spielmodus zeigen das ganze Lied in diesem Ablauf.
- **Setlisten mit Datum und 📌 Anheften:** Die Übersicht zeigt angeheftete oben, dann nach Datum.
- **Erinnerung an die Sicherung**, wenn die Lieder nur in diesem Browser liegen (ohne Cloud-Abgleich).
- **Liedinfo aufgeräumt:** Nr., Spalten, Ablauf und Link zum Anhören stecken unten unter „Erweitert“ –
  eingeklappt, daneben steht, was gesetzt ist.

## 2.9.0 – 28.11.2026 · Einfache Ansicht und Expertenmodus

- **Einfache Ansicht für den Anfang:** Ausgeblendet wird nur, was Fachwissen braucht oder Feineinstellung ist.
  Nützliches und Selbsterklärendes bleibt – z. B. neues Liederbuch, Teilen zum Mitbearbeiten oder nur zum
  Lesen (Abo), Live-Modus, Dropbox, „Was kann ich spielen?“, Capo-Hilfe, Tags und Notiz, Bridge und Hinweis.
- **Expertenmodus** (Einstellungen → App) zeigt zusätzlich: Setlisten, Noten, Metronom/Takt/Tempo/Dauer,
  ♯/♭-Schreibweise, Tab und Wiederholungen im Editor, Mehrfachauswahl, WebDAV/Nextcloud, Druck-Feinheiten
  und die Gestaltung von Titel & Interpret. Der Schalter wirkt sofort.
- **Klarere Knöpfe im Editor:** „[A] Akkord“ statt nur „[A]“, Erklärungen zu „?“ (Hilfe) und „↻ Refrain“.
- **Mundharmonika als eigener Schalter:** Harp-Tabs werden jetzt standardmäßig **nicht** angezeigt. Mit dem
  Schalter **Mundharmonika** gehen die Anzeige der Harp-Tabs sowie Harp-Hilfe, „Melodie als Harp-Tabs“ und
  die Harp-Einstellungen an (die Anzeige lässt sich danach wie gewohnt einzeln ausschalten).
- **Deutlich zu finden:** „So geht's los“ zeigt gleich oben, dass es mehr gibt, mit Knopf **Expertenmodus an**,
  und hat einen eigenen Eintrag **Mit Mundharmonika starten**; im Menü ⋯ steht **Mehr Funktionen …**.
- Der Expertenmodus versteckt nur Werkzeuge, nie Inhalte: Noten oder Tags in Liedern bleiben sichtbar,
  Einladungs-, Abo- und Live-Links funktionieren immer.
- **Nach dem Update ändert sich für bisherige Nutzer nichts:** Wer schon eigene Lieder, Setlisten, weitere
  Liederbücher oder die Cloud nutzt, behält den Expertenmodus; Mundharmonika ist an, wenn ein Lied Harp-Tabs hat.

## 2.8.2 – 27.11.2026 · Druck: nach Tags filtern

- **Liederbuch drucken – nach Tags filtern:** Das Filterfeld findet jetzt auch Tags und schlägt sie beim
  Tippen vor. Steht genau ein Tag im Feld, erscheinen nur Lieder mit diesem Tag. **Nur diese** wählt genau die gefilterten Lieder aus –
  z. B. alle Lieder mit Tag „Lagerfeuer“ auf einen Klick.

## 2.8.1 – 27.11.2026 · Automatisch anordnen

- **Automatisch anordnen** (Druckvorschau mit Doppelseiten, statt „Lücken füllen“): Die Lieder kommen
  möglichst alphabetisch, aber so umgestellt, dass mehrseitige Lieder links beginnen – mit möglichst kleinen
  Änderungen statt Leerseiten. Meist reicht es, ein kurzes Lied mit dem Nachbarn zu tauschen. Leerseiten
  bleiben nur, wenn kein einseitiges Lied mehr übrig ist. Mit **Rückgängig** in der Meldung.

## 2.8.0 – 27.11.2026 · Doppelseiten im Druck

- **Doppelseiten:** Neue Druck-Option – Lieder über mehrere Seiten beginnen immer auf einer linken Seite,
  damit man sie aufgeschlagen ganz sieht (Seite 1 liegt rechts, wie in einem Buch). Die Vorschau zeigt
  die Seiten dann nebeneinander wie ein aufgeschlagenes Liederbuch.
- **Leerseiten automatisch** – oder selbst sortieren: Ohne Leerseiten werden Lieder, die rechts beginnen
  würden, orange markiert. **Lücken füllen** zieht dafür jeweils ein einseitiges Lied davor (ab 2.8.1:
  „Automatisch anordnen“).
- **Reihenfolge der Lieder ändern:** im Druckdialog mit ↑ ↓, in der Vorschau per Rechtsklick bzw. lang
  drücken auf ein Lied (nach vorn / nach hinten). **A–Z** sortiert wieder alphabetisch. Seitenzahlen und
  Inhaltsverzeichnis passen sich automatisch an.

## 2.7.1 – 27.11.2026 · Refrain wiederholt ausgeschrieben

- **Refrain-Wiederholung ganz sichtbar:** Wo im Lied `{chorus}` („↻ Refrain“) steht, zeigen Vorschau und
  Spielmodus jetzt den ganzen Refrain noch einmal mit Text und Akkorden – statt nur „→ Refrain“. Eine Anzahl
  wie „2×“ bleibt dran. Im Druck bleibt es beim kurzen Verweis, damit das Liederbuch nicht länger wird.

## 2.7.0 – 27.11.2026 · Harp-Hilfe

- **Tabs auf einer anderen Mundharmonika spielen:** Bei Liedern mit Harp-Tabs steht über der Vorschau
  „Harp C“ – antippen öffnet die Harp-Hilfe (auch unter Liedinfo und per Rechtsklick auf die Vorschau).
  Du wählst die Harp, die du hast, und bekommst zwei Wege:
  - **Gleiche Tabs:** Das Lied wird passend transponiert, die Tabs bleiben, keine Bendings dazu.
  - **Gleiche Tonart:** Die Tabs werden für deine Harp umgeschrieben (nur in der Ansicht). Vorher steht da,
    wie viele Bendings nötig sind; fehlende Töne erscheinen als „?“. Auf Wunsch fest in den Liedtext.
- **Meine Harps:** Im Dialog ankreuzen, welche Mundharmonikas du hast – sie stehen dann oben und werden
  vorgeschlagen.
- **Für welche Harp sind die Tabs?** Neue Angabe `{harp: C}` im Lied. Fehlt sie, schätzt die App sie aus Tonart
  und Tabs und füllt sie im Dialog vor; beim Transponieren wandert die passende Harp mit.

## 2.6.4 – 27.11.2026 · Tags am Lied, Tag-Leiste einzeilig

- **Tags rechts an jedem Lied** in der Liederliste – je nach Breite der Liste bis zu drei, der Rest als
  „+2“ (alle Tags beim Drüberfahren). Ist ein Tag-Filter gewählt, steht dieser Tag vorne und hervorgehoben.
- **Tag-Leiste über der Liste nur noch eine Zeile hoch:** Bei vielen Tags seitwärts wischen bzw. am PC mit
  dem Mausrad über der Leiste blättern. Der gewählte Tag bleibt dabei im Blick.

## 2.6.3 – 26.11.2026 · Einladung öffnen auf Android

- **„API-Entwicklerschlüssel ist ungültig“ beim Öffnen einer Einladung** (vor allem auf Android): Die
  Google-Dateiauswahl meldet Google jetzt ausdrücklich die Adresse der App. Zusätzlich müssen beim
  API-Schlüssel neben docs.google.com auch die Adressen der App erlaubt sein – die Anleitung
  (docs/google-einrichtung.md) ist entsprechend korrigiert.
- Schließt man die Google-Auswahl mit **„✕ Schließen“**, weil sie einen Fehler zeigt, erklärt ein Hinweis,
  was hilft (anderer Browser oder anderes Gerät, Tracking-Schutz lockern).

## 2.6.2 – 26.11.2026 · Menüs im Dialog bedienbar

- Behoben: Im Dialog **Liederbücher** ließen sich die Einträge unter **Hinzufügen …** und **⋯** zwar sehen,
  aber nicht antippen – das Menü lag außerhalb des Dialogs, und ein offener Dialog sperrt alles außerhalb.
  Jetzt gehört das Menü zum Dialog.

## 2.6.1 – 26.11.2026 · Spielmodus und Handy

- **Transponieren im Spielmodus:** unter **⋯** stehen jetzt **− / +** für die Tonart (Tipp auf die Zahl:
  Originaltonart) und **♯/♭** für die Schreibweise. Gespeichert wird mit dem Lied wie in der Vorschau; bei
  einer Setliste gilt die Tonart nur für diesen Durchgang. Im Live-Modus bekommen alle die neue Tonart.
- Behoben: Am Handy blieben Knöpfe nach dem Antippen grau – im Spielmodus (heller Modus) die Pfeile zum
  Umblättern. Die graue „Maus darüber“-Farbe gibt es jetzt nur noch mit echter Maus.
- Behoben: Am Handy fehlte in der Vorschau die Wahl **♯/♭**, auch wenn transponiert war. Sie steht jetzt da,
  sobald transponiert ist; „Spielen“ zeigt dann auf schmalen Handys nur das Symbol, damit alles in eine Zeile passt.
- Nach dem Spielmodus zeigt die Vorschau gleich die dort gewählte Tonart.
- **♯/♭ in der Vorschau** wie im Spielmodus: ein Knopf, jeder Tipp wechselt automatisch → ♯ → ♭ (statt Aufklappmenü).

## 2.6.0 – 25.11.2026 · Liederbücher und Cloud in einem Dialog

- **Ein Dialog statt zwei:** *Liederbücher verwalten …* und der **Cloud**-Knopf öffnen jetzt denselben Dialog.
  Oben stehen alle Liederbücher, darunter das geöffnete Buch mit **Abgleich** und **Mit anderen teilen**.
- **Liste:** Jedes Buch zeigt Speicherort und Konto, das geöffnete einen Statuspunkt (grün = abgeglichen).
  Rechts **Öffnen** und **⋯** mit Umbenennen, Abgleich & Teilen, Entfernen bzw. Verlassen oder Abo beenden.
- **Hinzufügen …** bündelt *Neues Liederbuch*, *Einladung öffnen*, *Abo hinzufügen* und *Aus meinem Google
  Drive* – gefundene Bücher lassen sich dort einzeln hinzufügen.
- **Abgleich:** „Mit Google anmelden“ bzw. „Jetzt abgleichen“ steht direkt im Status-Kasten; *Trennen …* fragt
  vorher nach. Hintergrundinfos stehen unter „Mehr dazu“.
- **Teilen:** Mitglieder sehen jetzt auch Leser (einladen kann, wer bearbeiten darf). Eingeladene, die das
  Buch noch nicht geöffnet haben, sind mit „Einladung offen“ markiert. Wer ein Mitglied entfernt, räumt auch
  dessen offene Einladung weg. Ist ein Abo veröffentlicht, steht sein Stand da – mit **Link kopieren** und
  **Neu veröffentlichen …**. „Mit anderen teilen …“ erscheint nur noch, solange es beides nicht gibt.
- **„Mein Liederbuch“ lässt sich entfernen**, sobald es weitere Liederbücher gibt (⋯ → *Entfernen …*). Die App
  öffnet dann das nächste Buch; über *Hinzufügen … → „Mein Liederbuch“ wieder anlegen* kommt es leer zurück.
- **Mehrere Einladungen** stehen als Liste oben im Dialog, jede mit Öffnen und Ablehnen.
- Rückfragen (Umbenennen, Entfernen, Trennen, Abo beenden …) kommen jetzt als eigene kleine Dialoge statt
  als Fenster des Browsers.
- Behoben: Am Handy brach „Lieder aus … übernehmen“ beim neuen Liederbuch seltsam um.
- Behoben: Menüs (z. B. ⋯ an einem Liederbuch) öffneten sich hinter einem offenen Dialog – jetzt liegen sie immer obenauf.

## 2.5.6 – 25.11.2026 · Einladungslink kopieren

- Unter **Cloud → Mitglieder** gibt es jetzt **Link kopieren** (und am Handy **Link teilen …**), um den
  Einladungslink z. B. per WhatsApp zu schicken. Er öffnet das Liederbuch nur für Personen, die vorher per
  E-Mail eingeladen wurden – für alle anderen bleibt es zu (Google lässt sonst niemanden an die Datei).

## 2.5.5 – 25.11.2026 · Einladungen ohne Link

- Wer zu einem gemeinsamen Liederbuch eingeladen wird, sieht das jetzt direkt in der App: Beim Start
  erscheint „… hat dich zum Liederbuch „Band“ eingeladen“ – mit **Ansehen**. Unter **Liederbücher** steht
  die Einladung dann oben mit **Öffnen** (Datei einmal in der Google-Auswahl bestätigen – das verlangt
  Google) oder **Ablehnen**.
- Voraussetzung: Die eingeladene Person hat sich in ihrer App schon einmal mit dem Google-Konto angemeldet,
  an das die Einladung ging. Die Mail mit dem Link kommt weiterhin.
- Die Einladung liegt verschlüsselt auf den Servern des Live-Modus; sie verschwindet nach dem Öffnen oder
  Ablehnen, spätestens nach 60 Tagen wird sie nicht mehr gezeigt.

## 2.5.4 – 24.11.2026 · Liste, Editor und Vorschau einklappen

- Am Laptop/PC sitzen auf den Trennlinien zwischen den Bereichen kleine Pfeile **‹ ›**: Damit klappst du die
  **Liederliste**, den **Editor** oder die **Vorschau** ein – der Rest wird entsprechend breiter.
- Ein eingeklappter Bereich bleibt als schmale Leiste mit seinem Namen am Rand stehen; ein Klick darauf
  klappt ihn wieder auf. Liederliste auch mit **Strg+B**, Editor wie bisher mit **Strg+E**.
- Editor und Vorschau sind nie beide zu. Die Wahl merkt sich die App.
- Der Editor-Knopf links über der Vorschau ist dafür weggefallen.

## 2.5.3 – 24.11.2026 · Speichern-Knopf mit Diskette

- Über dem Editor steht jetzt eine **Diskette**: Antippen speichert sofort (wie Strg+S). Der Punkt daran zeigt
  den Speicherstand – grün = gespeichert, orange = noch nicht gespeichert. Gespeichert wird weiterhin auch
  automatisch.

## 2.5.2 – 24.11.2026 · Aufgeräumte Leiste über dem Editor

- Der Mülleimer über dem Editor ist weg. Löschen geht weiter in der Liederliste: Rechtsklick bzw. langes
  Antippen → **Löschen**, oder **Entf** (mit Rückgängig).
- Der Speicherstand ist nur noch ein kleiner Punkt: grün = gespeichert, orange = noch nicht gespeichert
  (der Text steht im Tooltip). Fehler beim Speichern stehen weiter als Text da.

## 2.5.1 – 24.11.2026 · Harp-Tabs mit Akkorden

- Melodie → Harp-Tabs: neuer Schalter **Akkorde mitnehmen**. Dann stehen die Akkorde aus den Noten über den
  Tabs – an dem Ton, über dem sie in den Noten stehen, z. B. für jemanden, der dazu Gitarre spielt.
  Die Akkorde werden wie alle Akkorde des Liedes transponiert; die Tabs bleiben, wie sie sind.
- Der Schalter erscheint nur, wenn über den Noten Akkorde stehen; die Wahl merkt sich die App.

## 2.5.0 – 24.11.2026 · Noten holen statt abschreiben

- Der Baustein **Noten** (am Handy ♪, Alt+N) öffnet jetzt den Dialog **Noten einfügen**:
  - **MusicXML-Datei** wählen oder hineinziehen (`.musicxml`, `.xml`, gepackt `.mxl`) – z. B. aus MuseScore,
    Sibelius, einer Notenscan-App oder von musescore.com. Die App macht daraus die Melodie mit Akkorden und
    Liedtext (erste Strophe), mit Wiederholungen, Bindebögen und Triolen. Bei mehreren Spuren wählst du aus.
  - **ABC aus dem Internet** einfügen (z. B. abcnotation.com): Titel, Komponist und Co. kommen aus den Noten
    heraus, mehrere Stücke auf einer Seite stehen zur Auswahl.
  - **Vorschau** vor dem Einfügen; fehlen im Lied Titel, Tonart, Takt oder Tempo, werden sie übernommen
    (leere Felder wie `{key: }` werden gefüllt).
  - **Leeres Gerüst** fügt wie bisher ein Gerüst zum Selberschreiben ein.
- Ein ganzes Notenstück (ABC mit Kopf oder MusicXML) direkt in den Editor eingefügt öffnet den Dialog von selbst.
- Alles läuft im Browser, auch offline.

## 2.4.5 – 24.11.2026 · Bausteine per Tastenkürzel

- Die Bausteine über dem Editor lassen sich jetzt ohne Maus einfügen, solange der Cursor im Editor steht:
  **Alt+A** Akkord, **Alt+S** Strophe, **Alt+R** Refrain, **Alt+B** Bridge, **Alt+T** Tab, **Alt+N** Noten,
  **Alt+C** Refrain wiederholen, **Alt+W** 2× (nochmal = öfter), **Alt+H** Hinweis.
- Die Kürzel stehen im Tooltip der Knöpfe, in der Syntax-Hilfe („?“ über dem Editor) und in der Übersicht der Tastenkürzel.

## 2.4.4 – 24.11.2026 · Knopf „In Google Drive suchen“

- Liederbücher → **In Google Drive suchen**: holt alle Liederbücher, die auf einem anderen Gerät mit demselben
  Google-Konto angelegt wurden, auf dieses Gerät – auch wenn die Meldung nach dem Abgleich verpasst wurde.
  Findet sie nichts, nennt die App das durchsuchte Konto; bei einem Fehler zeigt sie den Grund.
- Die Meldung nach dem Abgleich kommt wieder, wenn eine andere Meldung sie sofort verdrängt hat.

## 2.4.3 – 24.11.2026 · Liederbücher aus Google Drive auf jedem Gerät

- Ein Liederbuch, das auf einem anderen Gerät angelegt und mit Google Drive abgeglichen wurde, erscheint jetzt auch
  auf den anderen Geräten mit demselben Google-Konto: Nach dem Abgleich meldet die App „In deinem Google Drive liegt
  noch das Liederbuch …“ – mit **Hinzufügen** steht es oben in der Liederbuch-Auswahl, gleich mit Drive verbunden.
- Das gilt auch für Liederbücher, die du von dort aus mit anderen geteilt hast.
- Jedes Buch wird nur einmal angeboten; beim Verbinden mit Google Drive wird noch einmal nachgesehen.

## 2.4.2 – 24.11.2026 · Melodie als Harp-Tabs

- **Harp** am Notenabschnitt der Vorschau wandelt die Melodie in Mundharmonika-Tabs um (10-Kanal-Harp).
  Der Dialog schlägt die passende Harp vor und sagt für jede Tonart, ob alles ohne Bending geht oder wie
  viele Bendings, Overblows oder fehlende Töne nötig wären; darunter steht gleich das Ergebnis.
- **Einfügen** schreibt die Tabs als eigenen Abschnitt hinter die Noten – über den Silben des Liedtexts
  (ohne Liedtext als Tab-Zeile). Zu hohe oder zu tiefe Melodien werden um Oktaven verschoben, Töne, die es
  auf der Harp nicht gibt, stehen als „?“. Rückgängig geht im Editor.

## 2.4.1 – 24.11.2026 · Einstellungen für die Noten

- Neuer Bereich **Einstellungen → Noten**: Größe der Noten (60–160 %), Liedtext unter den Noten an/aus,
  Akkorde über den Noten an/aus und das Tempo, mit dem ▶ spielt, wenn die Liedinfo keins nennt.
- Das Muster im Einstellungsdialog zeigt eine kurze Melodie, damit man die Wirkung gleich sieht.
- Der Schalter „Noten“ bleibt unter *Anzeigen*.

## 2.4.0 – 24.11.2026 · Noten im Liederbuch

- **Melodie als Noten:** Im Lied darf jetzt ein Notenabschnitt stehen – `{start_of_abc: label="Melodie"}`
  … `{end_of_abc}` in ABC-Notation (einfache Textschreibweise für Noten). Er erscheint auf Notenlinien in
  Vorschau, Spielmodus und Druck, mit Liedtext und Akkorden, und passt sich der Breite an (auch
  zweispaltig und am Handy). Lieder bleiben normale .cho-Dateien.
- **Transponieren** verschiebt die Noten mit; die Akkorde über den Noten heißen wie im Liedtext.
  „Gitarren-Akkorde“ aus blendet sie mit aus.
- **▶ am Abschnitt** spielt die Melodie auf dem Klavier und markiert die aktuelle Note (Tempo aus der
  Liedinfo, sonst 100). Hält an bei Liedwechsel und beim Verlassen des Spielmodus. Der Klang liegt in der
  App und funktioniert auch offline.
- **Baustein „Noten“** über dem Editor (am Handy ♪): fügt ein Gerüst mit Takt und Tonart des Liedes ein.
  Fehlen Kopfzeilen wie `K:`, ergänzt die App sie. Versteht sie eine Stelle nicht, bleiben die Noten
  stehen und ein kleiner Hinweis erscheint. Die Übersicht **?** erklärt die Schreibweise.
- **Druck:** nie mitten durch eine Notenzeile umbrochen.
- **Ausblenden:** Einstellungen → Anzeigen → Noten, Rechtsklick auf die Vorschau oder ♪ im Spielmodus.
- Das Notenprogramm wird nur geladen, wenn ein Lied Noten hat – sonst keine zusätzliche Ladezeit. Nach dem
  ersten Besuch liegt es (wie der QR-Code für den Live-Modus) auch offline bereit.
- Abschnittsnamen dürfen jetzt auch in der Schreibweise `label="…"` stehen (ChordPro 6).
- Lied teilen als ChordPro mit Transposition: Tabs und Noten bleiben unverändert erhalten.

## 2.3.15 – 24.11.2026 · Aufgeräumt unter der Haube

Für Nutzer sieht alles aus wie vorher – der Code ist nach vielen kleinen Erweiterungen neu geordnet:

- „Zur Setliste hinzufügen“ und „In ein Liederbuch kopieren“ laufen für ein einzelnes Lied, das Abo und die
  Mehrfachauswahl jetzt über dieselben Funktionen. Kleine Angleichung dabei: Auch beim Kopieren aus einem
  Abo nach „Mein Liederbuch“ bietet die Meldung jetzt „Öffnen“ an und die Notiz zum Lied wird mitkopiert.
- Liederbücher (Auswahl oben, Verwaltung, Neues Liederbuch) und Cloud-Abgleich sind getrennte Teile, ebenso
  „Was kann ich spielen?“ und die Mehrfachauswahl in der Liederliste.
- Menüs rufen Teilen, Capo-Hilfe, Spielen, Veröffentlichen und Live direkt auf, statt fremde Knöpfe
  „anzuklicken“ – bricht nicht mehr unbemerkt, wenn ein Knopf umbenannt wird.
- CSS der Vorschau geordnet: „Akkorde per Antippen“ in eigener Datei, Handy-Regeln je Bereich an einer
  Stelle, eine unbenutzte Regel entfernt. Vorher/nachher verglichen – keine sichtbare Änderung.

## 2.3.14 – 24.11.2026 · Mehrere Lieder auf einmal

- **Mehrfachauswahl in der Liederliste:** mit dem Symbol ☑ über der Liste, über *Auswählen* im Rechtsklick- bzw.
  Lang-drück-Menü eines Liedes oder am PC mit **Strg+Klick** (Umschalt+Klick wählt einen ganzen Bereich).
  Im Auswahlmodus markiert ein Tipp, statt das Lied zu öffnen.
- **Leiste unten:** Anzahl, *Alle*, **Aktionen** und 🗑:
  - **In anderes Liederbuch kopieren** – Lieder, die es dort schon gibt, werden übersprungen; „Öffnen“ wechselt
    gleich ins Ziel-Liederbuch.
  - **Zur Setliste hinzufügen** – in eine vorhandene oder eine neue Setliste.
  - **Löschen** (auch mit Entf) – in den Papierkorb, mit „Rückgängig“.
- Esc oder ✕ beendet die Auswahl.

## 2.3.13 – 24.11.2026 · Mehr Platz für die Liederliste

- **Suche, „Was kann ich spielen?“ und Tags gleiten beim Runterscrollen weg** – die ganze Fläche gehört dann den
  Liedern, vor allem am Handy. Ein kleines Stück **hochscrollen holt sie sofort zurück**, an der aktuellen Stelle
  (die Liste springt nicht nach oben). Beim Tippen in Suche oder Griffe-Feld bleiben sie stehen. Die Buchstaben-
  Zeilen (A, B, C …) stehen dabei immer direkt darunter.

## 2.3.12 – 24.11.2026 · „Was kann ich spielen?“ einklappbar

- **Einklappbar, Filter bleibt aktiv:** Das Eingabefeld von „Was kann ich spielen?“ lässt sich einklappen – mit dem Pfeil
  am Knopf oder mit Enter bzw. „Fertig“ auf der Handy-Tastatur. Eingeklappt zeigt der Knopf kurz deine Griffe
  („🎸 G C D Em“), die Liste bleibt gefiltert. „aufheben“ schaltet den Filter aus; die Griffe bleiben gemerkt.
- **Kompakter:** Eingabe und „mit Capo“ stehen in einer Zeile statt untereinander.

## 2.3.11 – 23.11.2026 · Sicherung zurückholen trotz Abgleich

- **Fehler behoben:** Holte man mit einer Sicherung Lieder zurück, die in der Cloud schon als gelöscht vermerkt waren,
  verschwanden sie beim nächsten Abgleich wieder – der Gelöscht-Vermerk war neuer als der Stand der Sicherung.
  Jetzt gleicht die App vor dem Import einmal ab, und ein Lied, das hier gelöscht ist und aus der Sicherung
  zurückkommt, gilt als bewusste Wiederherstellung (mit jetziger Zeit) – es bleibt und kommt auch auf den anderen
  Geräten an.
- **Papierkorb: „Alle wiederherstellen“** – holt alle gelöschten Lieder auf einmal zurück, auch auf deinen anderen
  Geräten (ab zwei Liedern im Papierkorb).

## 2.3.10 – 23.11.2026 · Name des Liederbuchs gleicht mit ab

- **Ein Buch, ein Name auf allen Geräten:** Der Name eines Liederbuchs wird jetzt mit abgeglichen. Benennst du es
  auf einem Gerät um, heißt es nach dem nächsten Abgleich überall so – bei gemeinsamen Büchern für alle Mitglieder.
  Bei Widerspruch gewinnt die neueste Umbenennung; ein selbst gewählter Name gewinnt immer gegen den Standardnamen
  „Mein Liederbuch“ (ein auf dem Handy umbenanntes Buch heißt danach also auch auf dem Laptop so).
- **Google Drive:** Die Datei trägt den Namen des Buchs, z. B. „Liederbuch – DPSG Liederbuch.json“. Das persönliche
  Buch erkennt die App jetzt an einer unsichtbaren Kennung statt am Dateinamen – vorhandene „Liederbuch.json“
  werden beim ersten Abgleich gefunden und gekennzeichnet, es entsteht keine zweite Datei.
- **WebDAV:** Der Name steht in der Hinweisdatei `Liederbuch.json`; **Dropbox:** in der Liederbuch-Datei.
- Alle Geräte einmal neu laden: Eine ältere Version kann den abgeglichenen Namen sonst beim Schreiben wieder verlieren.

## 2.3.9 – 23.11.2026 · Spalten pro Lied auch in der Druck-Vorschau

- **Druck-Vorschau:** Rechtsklick bzw. lang drücken auf eine Seite eines Liedes → *wie eingestellt / einspaltig /
  zweispaltig* – nur für dieses Lied, die Vorschau setzt sofort neu. So sieht man direkt, ob ein Lied zweispaltig
  besser auf die Seite passt. Es ist dieselbe Einstellung wie Liedinfo → Spalten (dort bleibt sie auch).

## 2.3.8 – 23.11.2026 · Akkorde mit Stern (Am*)

- **Akkorde wie `Am*`, `G*` oder `D/F#*`** werden jetzt erkannt. Der Stern markiert z. B. bei Ultimate Guitar eine
  Griff-Variante. Beim Einfügen gilt eine Zeile damit als Akkordzeile, beim Transponieren bleibt der Stern
  (`Am*` → `Bm*`), Griffbild und „Was kann ich spielen?“ behandeln ihn wie den Akkord ohne Stern.

## 2.3.7 – 23.11.2026 · Cloud-Dialog aufgeräumt

- **Klarer Aufbau:** Der Titel nennt das Liederbuch („Cloud – „Mein Liederbuch““). Darunter zwei Karten:
  **Auf deinen Geräten abgleichen** und **Mit anderen teilen**.
- **Teilen an einer Stelle:** Statt eines Knopfs oben im Kopf plus einer eigenen Abo-Karte steht alles in der Karte
  „Mit anderen teilen“ – die Mitglieder (bei gemeinsamen Büchern in Google Drive), **Mit anderen teilen …** und
  **Abo veröffentlichen …**. Nur das Verbinden ist noch als roter Hauptknopf hervorgehoben.
- Der Datenschutz-Link steht in der Fußzeile statt mitten in der Karte.
- **Am Handy:** Speicherort-Knöpfe in einer Zeile („WebDAV“ statt „WebDAV / Nextcloud“), Fußzeile ohne Umbruch
  bzw. bei sehr schmalen Handys der Datenschutz-Link in einer eigenen kleinen Zeile.

## 2.3.6 – 23.11.2026 · Akkorde setzen: am Handy unter Bearbeiten

- **Am Handy** steht „Akkorde setzen“ jetzt unter **Bearbeiten**: Ein kleiner Umschalter **Text | Akkorde** direkt
  hinter dem „?“ in der Knopfleiste (keine eigene Zeile; bei sehr schmalen Handys „Text | Akk.“) wechselt zwischen
  dem ChordPro-Text und dem Lied wie in der Vorschau, wo Antippen Akkorde setzt. Die App merkt sich die Wahl.
  **Ansehen** ist am Handy wieder nur zum Ansehen.
- **Am PC** sitzt der Schalter als Knopf **[A] Akkorde** in der Leiste über der Vorschau statt schwebend über dem Lied.
- **Deutlich sichtbar:** feste Hinweisleiste „Tippe auf eine Silbe, um einen Akkord zu setzen“ (am PC mit „Fertig“)
  statt schwebendem Knopf und Hinweis-Meldung; antippbare Zeilen sind dauerhaft leicht unterstrichen.
- **Einrasten:** Ein Tipp auf ein Wort setzt den Akkord vor das Wort, bei „Gas-o-line“ vor die Silbe; steht im Wort
  schon ein Akkord, wird dieser ausgewählt. ◀ ▶ zum Feinjustieren bleibt.
- **Einfügestelle markiert:** ein roter senkrechter Strich in der Zeile, solange die Auswahl offen ist. Am Handy rückt
  die angetippte Zeile über die Auswahl, falls sie sonst verdeckt wäre.

## 2.3.5 – 23.11.2026 · Filter und Sortierrichtung sichtbar

- **„Was kann ich spielen?“:** Ist der Filter aktiv, steht über der Liste deutlich „Gefiltert: 12 von 40 Liedern“
  mit **aufheben** (die Griffe bleiben gemerkt).
- **Sortierrichtung:** Neben der Sortierung steht jetzt beschriftet, wie herum sortiert ist – *A–Z* / *Z–A* bzw.
  *neueste zuerst* / *älteste zuerst*; ein Klick dreht die Reihenfolge um (vorher gab es nur ein unbeschriftetes ↕).
  Lieder ohne Titel/Interpret und nie gespielte bleiben dabei am Ende.

## 2.3.4 – 23.11.2026 · Teilen entwirrt

- **Ein Einstieg „Mit anderen teilen …“** (Menü ⋯ und oben im Cloud-Dialog) fragt zuerst: Sollen die anderen
  **mitbearbeiten** (gemeinsames Liederbuch) oder **nur lesen** (Abo)? Danach geht es in den passenden Ablauf:
  - Mitbearbeiten: Liegt das Buch in Google Drive, direkt zu „Mitglieder“ (E-Mail eingeben, einladen). Sonst
    bietet die App an, es auf Google Drive umzustellen oder ein neues gemeinsames Liederbuch anzulegen und die
    Lieder zu übernehmen.
  - Nur lesen: zu „Veröffentlichen …“.
  - Außerdem von dort: ein einzelnes Lied schicken oder den Live-Modus starten.
- Im Cloud-Dialog heißt „Für eine Gruppe veröffentlichen“ jetzt **„Nur zum Lesen teilen (Abo)“**.

## 2.3.3 – 23.11.2026 · Akkorde per Antippen

- **Akkorde setzen per Antippen** (vor allem fürs Handy): Unten links in der Vorschau „Akkorde setzen“
  einschalten, auf eine Stelle im Liedtext tippen – es erscheint eine Auswahl mit den Akkorden des Liedes,
  „anderer Akkord …“ und „entfernen“. Mit ◀ ▶ rückt die Stelle um einen Buchstaben, oben steht z. B. „dar|ling“.
  Ein Tipp auf einen vorhandenen Akkord wählt ihn zum Ändern aus. Der Akkord landet an der richtigen Stelle
  im ChordPro-Text; „Rückgängig“ in der Meldung nimmt ihn wieder heraus.
- Bei transponierten Liedern wählt man in der angezeigten Tonart; in den Text wird zurücktransponiert geschrieben.

## 2.3.2 – 23.11.2026 · Verständliche Leiste über der Vorschau

- **Leiste über der Vorschau beschriftet:** Über jedem Wert steht klein, was er ist – **Tonart** G,
  **Takt · Tempo** 3/4 · ♩ 96 (Klick: Metronom), **Transponieren** − 0 +.
- **Schreibweise** (auto / ♯ / ♭) ist jetzt ein kleines Aufklappmenü statt dreier Knöpfe. Es erscheint, sobald
  transponiert wird oder eine Schreibweise gewählt ist – sonst über Rechtsklick bzw. langes Drücken auf das Lied.
- **Am Handy** bleibt alles in einer Zeile (auch bei 320 px Breite): „Original“ fällt dort weg (zurück auf 0
  transponieren oder lang drücken → Originaltonart), die Schreibweise zeigt sich nur, wenn eine gewählt ist.
- Ist die Vorschau-Spalte am PC schmal, blendet die Leiste zuerst Takt/Tempo, dann „Original“ aus, statt über den
  Rand zu ragen.

## 2.3.1 – 23.11.2026 · Aufgeräumte Kopfleiste am PC

- **Kopfleiste am PC:** Statt acht unbeschrifteter Symbole stehen oben rechts nur noch **Einfügen**, **Drucken**
  und **Live** – mit Beschriftung. Alles Weitere (Datei öffnen, Lied teilen, Sichern, Papierkorb, Einstellungen,
  Tastenkürzel) steht im Menü **⋯**, in Gruppen geordnet – dieselbe Liste wie am Handy.
- **Leiste anpassen:** Jede Aktion lässt sich an die Leiste anheften, z. B. Einstellungen oder Sichern, und die
  Reihenfolge ändern – unter ⋯ → *Leiste anpassen …* oder per Rechtsklick auf einen Eintrag bzw. Knopf.
  Bei wenig Platz zeigt die Leiste nur Symbole; reicht auch das nicht, rutschen die letzten Knöpfe ins Menü.

## 2.3.0 – 23.11.2026 · Live-Modus fürs Lagerfeuer

- **Live-Modus** (Menü ⋯ → Live-Modus): Einer singt vor und wählt die Lieder, alle anderen sehen sie sofort
  auf ihrem Handy – mit Akkorden in der richtigen Tonart.
  - **Vorsingen:** „Live starten“ zeigt einen QR-Code und einen Code zum Beitreten; „Link kopieren“/„Teilen“
    schickt den Link z. B. in den Gruppen-Chat. Jedes Lied, das du öffnest oder im Spielmodus zeigst, geht an
    alle, auch Textänderungen und die Tonart. Oben zeigt „LIVE · 3“, wie viele mitsingen.
  - **Mitsingen:** QR-Code scannen oder Code eingeben – ohne eigenes Liederbuch und ohne Konto. Das Lied
    erscheint im Spielmodus; mit −/+ transponierst du zusätzlich nur für dich (z. B. mit Capo), „Übernehmen“
    legt es in dein eigenes Liederbuch. Wer später dazukommt, sieht sofort das aktuelle Lied.
  - Alle Geräte brauchen Internet (mobile Daten reichen). Die Lieder gehen Ende-zu-Ende verschlüsselt über
    öffentliche Vermittlungs-Server (HiveMQ, EMQX) – siehe Datenschutzerklärung, Abschnitt 5.

## 2.2.12 – 23.11.2026 · Spaltenbreiten einstellbar

- **Breite von Liederliste, Editor und Vorschau** lässt sich auf breiten Bildschirmen ändern: die Trennlinie
  rechts neben der Liste bzw. dem Editor ziehen. Doppelklick stellt die Standardbreite wieder her; mit Tab
  angewählt geht es auch mit ← / →. Die Breiten bleiben auf dem Gerät gespeichert (die Liste höchstens 40 %
  des Fensters, Editor und Vorschau mindestens 260 px).

## 2.2.11 – 23.11.2026 · Optionen je Liederbuch per Rechtsklick

- **Liederbuch-Auswahl oben links** ist jetzt ein eigenes Menü: **Rechtsklick** (am Handy: lang drücken) auf ein
  Buch zeigt seine Optionen – Öffnen, Umbenennen, Entfernen (bzw. Verlassen/Abo beenden) und beim geöffneten Buch
  die Cloud-Einstellungen. Rechtsklick auf den Namen oben öffnet die Optionen des geöffneten Buchs.- Lange Buchnamen werden oben sauber mit „…“ gekürzt.

## 2.2.10 – 23.11.2026 · Pfeiltasten blättern im Zwei-Spalten-Modus

- **→ / ← blättern zweispaltig um** (eine Doppelseite weiter/zurück), statt das Lied zu wechseln. Viele
  Bluetooth-Blätterpedale senden genau diese Tasten – damit überspringt das Pedal keine Lieder mehr.
  Nach der letzten Seite geht es wie gewohnt zum nächsten Lied; einspaltig wechseln →/← weiter das Lied.

## 2.2.9 – 23.11.2026 · Zwei Spalten: von Hand umblättern

- **Zweispaltiger Spielmodus von Hand blätterbar:** rechts bzw. links ins Lied tippen, waagerecht wischen
  (nach links = weiter), die Pfeile ‹ › an den Rändern oder Mausrad/Touchpad. Bisher ging das nur mit Tastatur
  oder Pedal – auf dem Tablet ohne Tastatur gar nicht.
- **Schnelles Mehrfach-Blättern** (z. B. zweimal kurz aufs Pedal) geht nicht mehr verloren: Dreimal drücken sind
  jetzt drei Seiten, vorher manchmal nur zwei.
- Beim Wechsel zum nächsten Lied springt eine gerade laufende Blätter-Bewegung nicht mehr ins neue Lied hinein.

## 2.2.8 – 23.11.2026 · Feld „Dauer“ in der Liedinfo

- **Dauer** steht jetzt in der Liedinfo neben Tempo (z. B. `3:20`). Danach richtet sich, wie schnell der
  Spielmodus scrollt bzw. umblättert – ohne Angabe nimmt er 3 Minuten an. Bisher ging das nur mit `{duration: …}` im Text.
  Die Dauer erscheint auch in der Kurzzeile der Liedinfo; eine ungültige Eingabe (z. B. „3,20“) wird rot umrandet.

## 2.2.7 – 22.11.2026 · Übersichtlicher am Handy, leichter Einstieg

- **So geht's los:** Solange ein Liederbuch höchstens ein Lied hat, zeigt die Liste vier Wege zum Start –
  Lied schreiben, Lied aus dem Netz einfügen, Datei öffnen, mit anderen Geräten abgleichen. „Ausblenden“ blendet sie dauerhaft aus.
- **Einstellungen am Handy:** Oben stehen die Bereiche als Knöpfe (Anzeigen, Liedtext, Akkorde & Harp, Titel & Interpret,
  Druck, App); darunter erscheint immer nur der gewählte Bereich statt einer langen Liste. Schalter stehen neben ihrem Text,
  der Kopf ist kürzer, „Zurücksetzen“ und „Speichern“ passen in eine Zeile.
- **Leiste über dem Lied (Handy):** „Spielen“ ist beschriftet; ♯/♭ erscheint erst beim Transponieren – sonst passt alles in eine Zeile.
- **Editor am Handy:** Die Einfüge-Knöpfe brauchen zwei statt vier Zeilen.
- **Tastenkürzel** fehlen im Menü auf reinen Touch-Geräten (dort gibt es keine Tastatur).

## 2.2.6 – 22.11.2026 · Installieren-Hilfe fürs iPhone

- **⋯ → Installieren** gibt es jetzt auch auf dem iPhone/iPad (und auf Android, wenn der Browser die
  Installation gerade nicht selbst anbietet). Statt der Installation öffnet sich dort eine kurze Anleitung
  passend zu Gerät und Browser – auf dem iPhone: ••• → Teilen → „Zum Home-Bildschirm“.
- Läuft die Seite im eingebauten Browser einer anderen App (z. B. nach einem Link aus WhatsApp oder Mail),
  sagt die Hilfe, dass man sie erst in Safari bzw. Chrome öffnen muss, und bietet „Adresse kopieren“ an.
- Als installierte App ist der Eintrag weg.

## 2.2.5 – 22.11.2026 · Datenschutzerklärung

- Neue **Datenschutzerklärung** (`datenschutz.html`), verlinkt in den Einstellungen und im Cloud-Dialog:
  kein eigener Server, keine Tracker; was die App auf dem Gerät speichert und was sie mit Google Drive,
  Dropbox und WebDAV macht. Google verlangt sie, damit die App für alle Google-Konten freigegeben
  („veröffentlicht“) werden kann.

## 2.2.4 – 22.11.2026 · Eigener Dialog „Liederbücher“, Mein Liederbuch umbenennen

- **Liederbücher** haben einen eigenen, kleinen Dialog (oben in der Auswahl „Liederbücher verwalten …“):
  Liste mit Speicherort, Neues Liederbuch, Einladung öffnen, Abo hinzufügen. Der **Cloud**-Dialog zeigt
  nur noch Abgleich, Mitglieder und Veröffentlichen des geöffneten Buchs; unten führt „Liederbücher …“
  hinüber und zurück.
- **„Mein Liederbuch“ lässt sich umbenennen**; Meldungen wie „In … kopieren“ nennen den neuen Namen.
- **Welches Google-Konto?** Der Cloud-Dialog zeigt beim Abgleich über Google Drive das Konto des
  geöffneten Buchs (z. B. „Google Drive · name@gmail.com“), auch in der Meldung „Anmeldung abgelaufen“.
- **Kontoauswahl für jedes Buch:** Auch „Mein Liederbuch“ fragt bei der ersten Anmeldung (oder nach dem
  Trennen) nach dem Google- bzw. Dropbox-Konto – bisher nur die weiteren Bücher.
- Neue Liederbücher starten leer – das Beispiellied gibt es nur noch beim allerersten Start.
- README: wie man ein Buch zu einem anderen Speicherort umzieht (Trennen, anderen Speicherort wählen,
  Verbinden); Dropbox-Abschnitt gilt jetzt für jedes Buch.
- Im Hintergrund: Vor jeder Veröffentlichung laufen jetzt automatisch alle Tests (`npm test`, kopfloser
  Browser) samt Prüfung, dass die Kopfleiste am Handy nicht über den Rand ragt – schlägt etwas fehl,
  wird nichts veröffentlicht.

## 2.2.3 – 22.11.2026 · Kopfleiste am Handy passt wieder

- Seit 2.2.1 war die Liederbuch-Auswahl oben so breit wie ihr längster Eintrag („Liederbücher
  verwalten …“) – am Handy rutschten Cloud und Menü (⋯) über den Rand, man musste nach links wischen.
  Jetzt ist sie nur so breit wie der Name des geöffneten Buchs, lange Namen werden mit „…“ gekürzt.

## 2.2.2 – 22.11.2026 · Google-Dateiauswahl lässt sich immer schließen

- Über der Google-Dateiauswahl (Einladung öffnen) liegt jetzt ein eigener Knopf **✕ Schließen**;
  auch die Esc-Taste schließt sie. Zeigt Google dort einen Fehler (z. B. „Der API-Entwicklerschlüssel
  ist ungültig“), hat die Auswahl selbst keinen Knopf zum Schließen. Danach geht der Cloud-Dialog wieder auf.

## 2.2.1 – 22.11.2026 · Neues Liederbuch direkt oben in der Auswahl

- Die Liederbuch-Auswahl oben links ist jetzt immer da und hat zwei neue Einträge:
  **＋ Neues Liederbuch …** (öffnet gleich das Formular zum Anlegen) und **Liederbücher verwalten …**.
  Man muss dafür nicht mehr im Cloud-Dialog suchen.

## 2.2.0 – 22.11.2026 · Mehrere Liederbücher mit eigenem Speicherort

- **Neues Liederbuch** (Cloud → Liederbücher auf diesem Gerät): beliebig viele eigene Liederbücher,
  jedes mit eigenem Speicherort – nur auf diesem Gerät, Google Drive, Dropbox oder WebDAV.
  Optional mit den Liedern des geöffneten Buchs.
- **Eigenes Konto pro Liederbuch:** Bei der ersten Anmeldung fragt Google bzw. Dropbox nach dem Konto;
  die App merkt es sich und meldet beim nächsten Mal wieder beim richtigen Konto an.
- Google Drive und Dropbox: Jedes weitere Buch ist eine eigene Datei `Liederbuch – <Name>.json`.
  WebDAV: eigener Ordner, vorbelegt neben dem Ordner des geöffneten Buchs.
- In der Liste steht bei jedem Buch, wo es abgeglichen wird; neu sind **Umbenennen** und **Entfernen**.
- **Einladung öffnen** fragt nach dem Google-Konto – die Einladung kann an ein anderes Konto gegangen sein.
- Abgeglichen wird wie bisher das geöffnete Liederbuch. „Mein Liederbuch“ und bestehende geteilte
  Bücher behalten ihre Einstellungen und Anmeldungen.
- Der Live-Modus rückt im Fahrplan auf Punkt 24.

## 2.1.2 – 22.11.2026 · Gemeinsame Liederbücher auch neben WebDAV/Dropbox

- Gleicht das persönliche Liederbuch über WebDAV/Nextcloud oder Dropbox ab, lassen sich trotzdem
  gemeinsame Liederbücher über Google Drive anlegen und Einladungen öffnen. Die Google-Anmeldung
  kommt dabei von selbst; das persönliche Liederbuch bleibt bei seinem Speicherort.
- Die Google-Anmeldung in einem gemeinsamen Liederbuch schaltet den automatischen Abgleich des
  persönlichen Liederbuchs (z. B. über WebDAV) nicht mehr ab.

## 2.1.1 – 22.11.2026 · Einladung öffnen: Dateiauswahl nicht mehr verdeckt

- Beim Öffnen einer Einladung schließt sich der Cloud-Dialog jetzt von selbst, damit die
  Google-Dateiauswahl sichtbar ist. Bricht man dort ab, geht der Cloud-Dialog wieder auf.
- Anleitung zur Google-Einrichtung: Der API-Schlüssel braucht als Website `https://docs.google.com/*`
  und als APIs Picker und Drive – sonst meldet die Dateiauswahl „API-Entwicklerschlüssel ist ungültig“.

## 2.1.0 – 21.11.2026 · Google Drive: nur noch „Mit Google anmelden“

- **Einfachere Anmeldung:** Für Google Drive genügt jetzt „Mit Google anmelden“ – Client-ID und
  Schlüssel trägt niemand mehr ein, sie sind fest in der App hinterlegt (Einrichtung einmalig, siehe
  `docs/google-einrichtung.md`).
- **iPhone/iPad:** In der installierten App öffnet sich kein Anmeldefenster mehr, die Seite wechselt
  kurz zu Google und zurück.
- **Teilen per E-Mail mit Rechten:** Unter *Cloud → Mitglieder* einladen und wählen, ob die Person
  **nur lesen** oder **bearbeiten** darf; Rechte lassen sich jederzeit ändern. Auch „Mein Liederbuch“
  lässt sich so teilen.
- **Einladung mit einem Klick:** Die Mail enthält einen Link zur App. Öffnen, mit Google anmelden,
  die vorgewählte Datei bestätigen – fertig.
- **Nur lesen:** Wer nur Leserechte hat, sieht das Liederbuch schreibgeschützt (Leiste „Nur lesen“),
  bekommt Änderungen automatisch und kann einzelne Lieder ins eigene Liederbuch kopieren. Google lässt
  ohne Schreibrecht ohnehin keine Änderung zu.
- **Klarere Meldungen**, wenn die Anmeldung abgelaufen, widerrufen oder bei Google falsch eingerichtet ist.
- **Abo über den Webserver:** Transposition und ♯/♭-Schreibweise gehen jetzt mit. Abonnenten können
  selbst umstellen, bis der Herausgeber sie ändert. Ältere Abo-Dateien funktionieren weiter.

## 2.0.1 – 21.11.2026 · Fertige App als Download, NAS aktualisiert sich selbst

- **Fertige App zum Herunterladen:** Jede neue Version steht auf GitHub unter *Releases* als
  `liederbuch.zip` bereit – entpacken und auf einen beliebigen Webspace legen, fertig.
- **Die NAS kann sich selbst aktuell halten:** Ein kleines Skript (`tools/nas-update.sh`) holt jede neue
  Fassung automatisch und legt sie in den Web-Ordner. Einrichtung in der QNAP-Anleitung.

## 2.0.0 – 21.11.2026 · Umstellung auf Vite (neue Hauptversion)

- **Für Nutzer ändert sich nichts** – die App sieht gleich aus und funktioniert wie vorher, auch offline.
- **Schneller beim ersten Laden:** Alle Programmteile und Stile werden zu je einer Datei zusammengefasst
  statt rund 90 einzelner Dateien.
- **Neue Version auf GitHub Pages:** wird nach jedem Push automatisch gebaut und veröffentlicht.
- **Für die eigene NAS:** Statt der Quelldateien wird jetzt der Inhalt des Ordners `dist/` kopiert
  (erzeugt mit `npm run build`).
- Grundlage für die nächsten Schritte: einfachere Google-Anmeldung und Live-Modus mit fertigen Bibliotheken.

## 1.28.0 – 21.11.2026 · Dropbox als Speicherort

- **Neuer Speicherort Dropbox** (Cloud → Abgleich → Speicherort): Das persönliche Liederbuch wird über
  deine Dropbox zwischen allen Geräten abgeglichen. „Verbinden“ führt kurz zu Dropbox und wieder zurück.
- **Bleibt verbunden:** Anders als bei Google muss man sich nicht nach einer Stunde neu anmelden.
- Die App sieht in deiner Dropbox nur ihren eigenen Ordner (*Apps → Name der App*), dort liegt
  `Liederbuch.json`.
- Einmalig nötig: eine kostenlose Dropbox-App anlegen und deren App-Schlüssel eintragen
  (Anleitung im README, „Dropbox“).
- Auf dem Handy passen die drei Speicherorte nebeneinander (Beschriftung bricht um).

## 1.27.0 – 19.11.2026 · Cloud-Dialog übersichtlicher

- Der Cloud-Dialog ist in klar getrennte Bereiche gegliedert (wie die Einstellungen):
  **Liederbücher auf diesem Gerät** · **Abgleich zwischen Geräten** · **Mitglieder** (nur gemeinsame
  Liederbücher) · **Für eine Gruppe veröffentlichen**.
- **Abos in der Liste:** Bei jedem abonnierten Liederbuch stehen jetzt die **Adresse** (mit „Kopieren“),
  Herausgeber, Stand und Anzahl der Lieder, dazu „Jetzt aktualisieren“ und **„Abo beenden“** – auch für
  Abos, die gerade nicht geöffnet sind.
- „Verbinden“ und „Trennen“ sitzen jetzt im Bereich „Abgleich“, nicht mehr ganz unten. Ist ein Abo
  geöffnet, blendet der Dialog die Einstellungen zum Abgleich aus (ein Abo wird nie abgeglichen).
- Der lange WebDAV-Erklärtext ist eingeklappt („Was passiert dort? Was muss der Server können?“).

## 1.26.3 – 19.11.2026 · Vom Abo zurück zu den eigenen Liedern

- **„Mein Liederbuch“** in der Abo-Leiste über der Liste: ein Tipp, und du bist wieder bei deinen eigenen
  Liedern. (Wechseln geht weiterhin auch oben über den Namen des Liederbuchs.)
- Nach dem Abonnieren erklärt ein Hinweis, wie man zwischen Abo und eigenen Liedern wechselt. Die eigenen
  Lieder waren nie weg – das Abo ist ein eigenes Liederbuch.

## 1.26.2 – 19.11.2026 · Abo-Datei heißt wie das Abo

- **Dateiname beim Herunterladen:** Die Abo-Datei heißt jetzt wie der eingetragene Name (z. B.
  „Die-Gedanken-sind-frei-….json“) statt immer „Mein-Liederbuch-…“. Die vorgeschlagene Adresse ändert sich
  beim Tippen mit – außer man hat sie selbst angepasst oder schon unter ihr veröffentlicht (dann bleibt
  der Einladungslink gleich).

## 1.26.1 – 19.11.2026 · Abo automatisch veröffentlichen, keine alten Serveradressen

- **Automatisch aktualisieren** (beim Veröffentlichen ankreuzen): Ändern sich Lieder oder Setlisten des Abos,
  veröffentlicht die App etwa 20 Sekunden später von selbst neu – auch bei Änderungen, die über den
  Sync-Ordner von anderen Geräten kommen. Läuft, solange die App beim Herausgeber geöffnet ist; Fehler
  werden einmal gemeldet.
- **Keine fremde Serveradresse mehr:** „Für eine Gruppe veröffentlichen“ bot bisher jede irgendwann
  gespeicherte WebDAV-Adresse als Ziel an und zeigte deren Servernamen. Jetzt nur noch den Sync-Ordner, über
  den die App gerade abgleicht – und ohne Servernamen („in euren Sync-Ordner“).
- **Gespeicherte Adresse und Zugangsdaten löschen:** neuer Knopf im Cloud-Dialog unter WebDAV (solange
  nicht verbunden), um eine alte Adresse loszuwerden.

## 1.26.0 – 19.11.2026 · Liederbücher abonnieren (private Gruppen)

- **Für eine Gruppe veröffentlichen** (Cloud → Liederbücher): alle Lieder, Lieder mit einem Tag oder eine
  Setliste. Die Datei kommt in den WebDAV-Ordner (Unterordner „Abo“, Abonnenten melden sich dort an)
  oder zum Herunterladen. Danach gibt es einen Einladungslink; erneut veröffentlichen ersetzt die Datei,
  der Link bleibt. Notizen und eigene Transpositionen gehen nicht mit.
- **Abonnieren** per Einladungslink oder „Abo hinzufügen …“. Das Abo ist ein eigenes Liederbuch, **nur zum
  Lesen**, und aktualisiert sich beim Öffnen und alle 30 Minuten („3 neu, 1 geändert“). Transponieren,
  eigene Notizen, Spielen und Drucken gehen; eigene Transposition und Notiz bleiben bei Aktualisierungen.
- **In „Mein Liederbuch“ kopieren** (Rechtsklick) macht aus einem abonnierten Lied eine eigene,
  bearbeitbare Fassung.
- Leiste über der Liste mit Stand, „Aktualisieren“ und „Beenden“. Abos werden nie mit der eigenen Cloud
  abgeglichen.
- Hinweis zum **Urheberrecht** beim Veröffentlichen (nur privater Kreis) und im README. Die Datei ist
  lesbares JSON und nicht verschlüsselt – geschützt durch den Ordner mit Anmeldung.

## 1.25.1 – 18.11.2026 · Harp-Tabs in Blau, Farbe einstellbar

- **Harp-Tabs jetzt blau statt türkis-grün:** Bei Rot-Grün-Schwäche waren sie kaum vom Rot der Akkorde zu
  unterscheiden (Farbabstand bei Rot-Schwäche 28, jetzt 84; bei Grün-Schwäche 52, jetzt 111).
- **Farbe der Harp-Tabs einstellbar** unter Einstellungen → *Akkorde & Harp-Tabs* (Blau, Lila, Schwarz, Grau,
  das bisherige Türkis oder eine eigene Farbe) – z. B. falls die Akkorde selbst blau sind.

## 1.25.0 – 18.11.2026 · Einstellungen übersichtlicher, Akkorde ausblendbar

- **Gitarren-Akkorde ausblenden:** neuer Schalter unter Einstellungen → Anzeigen. Aus: nur Text (und
  Mundharmonika-Tabs) – Akkorde, reine Akkordzeilen wie `| C | G |`, Akkordraster und Griffbilder
  verschwinden in Vorschau, Spielmodus und Druck. Auch per Rechtsklick auf die Vorschau und im
  Spielmodus (Knopf **Akk.**, Taste **A**).
- **Einstellungen neu gegliedert** – nach Fragen statt nach Technik:
  **Anzeigen** (alle Ein/Aus-Schalter zum Inhalt an einer Stelle), **Liedtext**, **Akkorde**,
  **Titel & Interpret** (mit Unterüberschriften „Titel“ und „Interpret“), **Druck**, **App**
  (Speicher und Version zusammen).
- Optionen, die gerade nicht wirken, sind **ausgegraut** – z. B. „Griffbilder“ ohne Akkorde oder die
  Interpret-Gestaltung, wenn der Interpret ausgeblendet ist. Unteroptionen sind eingerückt.
- **Bereiche klar abgegrenzt:** Jeder Bereich hat eine farbige Kopfleiste mit demselben Symbol wie in der
  Navigation, eine rote Kante links und mehr Abstand zum nächsten; Unterüberschriften („Titel“,
  „Interpret“) sind eine Stufe kleiner.

## 1.24.1 – 17.11.2026 · harptabs.com genauer, Doppeltöne, Enter in Dialogen

- **Töne an der richtigen Silbe:** Auf harptabs.com stehen die Zahlen oft eine Spalte neben dem Silbenanfang
  (das Minuszeichen belegt eine Spalte). Beim Einfügen rücken sie jetzt auf den Wortanfang – aus
  `I[4]'ve` wird `[4]I've`. Bei Wörtern mit Bindestrich („Gas-o-line“) auf den Silbenanfang. Genau gesetzte
  Tabs (z. B. `Su[-4]sanna`) bleiben, wie sie sind.
- **Harp-Zeile mit wenigen Tönen** (z. B. nur `4    4`) zwischen Akkordzeile und Text wird jetzt erkannt.
- **„Key: C Major (… on a C Harp)“** wird ein Hinweis statt Liedtext.
- **Lesezeichen „Ins Liederbuch“** übernimmt auf harptabs.com auch Titel und Interpret (Lesezeichen dafür
  einmal neu anlegen).
- **Mehrere Löcher gleichzeitig** werden als **(7 8)** angezeigt – in Vorschau, Spielmodus, Druck und beim
  Teilen als Text. Im Editor gehen `[7 8]`, `[(7 8)]`, `[7,8]` und `[7+8]`.
- **Enter bestätigt Dialoge:** Enter drückt den roten Knopf (z. B. „Speichern“, „Als neues Lied anlegen“).
  Vorher löste Enter „Abbrechen“ aus, weil das der erste Knopf ist. In großen Textfeldern bestätigt Strg+Enter.

## 1.24.0 – 17.11.2026 · Einfügen von harptabs.com

- **Akkorde, Harp-Tabs und Text in einer Zeile:** Steht über dem Liedtext eine Zeile mit Gitarren-Akkorden
  und eine mit Mundharmonika-Tönen (wie oft auf harptabs.com), wird beim Einfügen alles in eine Zeile
  geschrieben – z. B. `[Em][4]Ich geh hinaus`. Die Reihenfolge der beiden Zeilen ist egal.
- **Schreibweisen von harptabs.com:** `-6-6` (Töne ohne Leerzeichen) behält jeden Ton an seiner Stelle,
  `7,8` bzw. `4+5` (zwei Löcher zugleich) wird `[7 8]`, `-3"` (ganzer Ton gebogen) wird `[-3'']`.
- **Intro, Solo & Co.:** Ein Abschnitt wie „INTRO:“ oder „SOLO 1:“ endet an der Leerzeile, wenn danach
  gesungen wird – vorher galt sonst das ganze restliche Lied als Intro.

## 1.23.1 – 16.11.2026 · Dokumentation

- **Architektur-Beschreibung** [`docs/architektur.md`](docs/architektur.md): Schichten, Datenmodell, was beim
  Bearbeiten und Abgleichen passiert, Ereignisse zwischen den Modulen, Diagramme.
- **API-Dokumentation** [`docs/api/`](docs/api/README.md): eine Seite pro Modul mit allen Funktionen, Parametern,
  Rückgabewerten, Klassen und Methoden sowie „Benutzt“ / „Benutzt von“ – erzeugt aus den JSDoc-Kommentaren
  (ähnlich Doxygen) mit `python tools/make-docs.py`, ohne zusätzliche Programme.
- Alle exportierten Funktionen und Methoden haben jetzt einen Kommentar (77 ergänzt);
  `python tools/make-docs.py --check` meldet künftig fehlende.
- Zeichenklasse für Akzente in `core/text.js` wieder lesbar geschrieben.

## 1.23.0 – 16.11.2026 · Wartbarkeit

Keine neuen Funktionen, das Aussehen ist unverändert – der Code ist für Menschen leichter zu pflegen.

- **`app.js` aufgeteilt:** aus 1 414 Zeilen wurden 120; der Rest steckt in kleinen Modulen unter `src/ui/`
  (Liste, Lied öffnen/speichern, Einfügen, Dateien, Teilen, Papierkorb, Kontextmenüs …).
- **Gemeinsame Hilfen** (`ui/dom.js`): `$`, `toast`, `ask(dialog)`, `download` nur noch einmal statt in sieben Kopien.
- **Ordner `src/formats/`:** alles rund um Dateien (.cho, ZIP, Sicherung, Ultimate-Guitar-Import) an einem Ort.
- **`core/text.js`:** Sortieren, Suchtext vereinfachen und Zeilenenden vereinheitlichen gibt es nur noch einmal.
- **`prefs.js`:** alle Werte, die sich ein Gerät merkt, mit Schlüssel und Standardwert an einer Stelle.
- **Tastenkürzel aus einer Tabelle** (`ui/shortcuts.js`): daraus entstehen die Tastenabfrage und die Übersicht „?“.
- **CSS nach Bereichen** in `src/styles/` statt einer großen `app.css`.
- Spielmodus-Rechnungen (`core/play-scroll.js`) und der HTTP-Teil von WebDAV (`sync/webdav-client.js`) getrennt.
- Typbeschreibungen für den Editor (`types.js`, `jsconfig.json`), `.editorconfig`, `.prettierrc.json`,
  Werkzeug `tools/css-snapshot.js` zum Vergleichen von CSS-Änderungen. 15 neue Tests (insgesamt 248).

## 1.22.0 – 16.11.2026 · Bedienbarkeit

- **Handy:** Liedinfo anfangs eingeklappt und höchstens halb so hoch wie der Bildschirm; die Bausteine über dem
  Editor brechen um statt abgeschnitten zu werden; die Lupe verdeckt die Suche nicht mehr; Knöpfe auf
  Touch-Geräten mindestens 44 px groß.
- **Spielmodus:** am Handy nur eine Leiste (Schließen, Liedwechsel, Titel, Start/Stopp), der Rest unter „⋯“;
  bei Setlisten „3 / 12 · Nächstes: …“ unter dem Titel; Schriftgröße wird pro Lied gemerkt.
- **Liste sortierbar** nach Titel, Interpret, zuletzt geändert oder zuletzt gespielt.
- **Doppelte Lieder:** Beim Einfügen, über das Lesezeichen und beim Öffnen von Dateien fragt die App nach –
  überspringen, vorhandenes ersetzen oder als Kopie anlegen.
- **Tastenkürzel-Übersicht** mit Taste **?** oder im Menü.
- Einstellungen: Muster einklappbar. Cloud: Verbindungsfehler bleiben mit Tipp im Dialog stehen, das betroffene
  Feld wird markiert. Druckdialog: „Drucken / PDF“ direkt neben „Vorschau“.
- **ZIP öffnen** zeigt danach, welche Lieder und Setlisten geändert oder neu sind.

## 1.21.0 – 16.11.2026 · ZIP öffnen gleicht Dateien ab

- Beim Öffnen einer Sicherung werden die `.cho`- und `.txt`-Dateien mit der JSON verglichen: **von Hand
  geänderte Dateien gewinnen**, neue Dateien werden neue Lieder bzw. Setlisten. Fehlende Dateien löschen nichts.
- Ohne JSON in der ZIP werden die Dateien mit dem aktuellen Liederbuch abgeglichen.

## 1.20.2 – 16.11.2026

- Einstellungen: Die Bereiche lassen sich einklappen; der Zustand bleibt gespeichert.

## 1.20.0 – 16.11.2026 · Liedkopf

- Interpret wahlweise **in einer Zeile neben dem Titel** („Titel – Interpret“).
- Bei zweispaltigen Liedern steht der Liedkopf über beiden Spalten; die zweite Spalte beginnt erst darunter.

## 1.19.0 – 16.11.2026

- **Spalten pro Lied:** In der Liedinfo lässt sich ein Lied ein- oder zweispaltig setzen (`{columns: 2}`), das geht
  der allgemeinen Einstellung vor.

## 1.18.0 – 16.11.2026

- **Titel & Interpret gestaltbar:** Schrift, Größe, fett, Großbuchstaben, Farbe, kursiv, Ausrichtung.

## 1.17.0 – 16.11.2026

- Druck: Schrift und Seitenzahlen sind in „Optionen …“ eingezogen. Jede Option lässt sich mit 📌 als
  **Schnellwahl** in die Leiste über der Druckvorschau heften.

## 1.16.0 – 16.11.2026

- Druck: **Seitenzahlen** in den Einstellungen abschaltbar.

## 1.15.0 – 16.11.2026 · Sichern als ZIP

- „Sichern“ erzeugt eine ZIP-Datei mit lesbaren `.cho`-Liedern, Setlisten als `.txt`, einer vollständigen
  JSON-Sicherung (inkl. Papierkorb) und einer LIESMICH-Datei. Die ZIP lässt sich mit „Datei öffnen“ wieder einlesen.

## 1.14.0 – 16.11.2026

- **WebDAV-Ablage rein im ChordPro-Format:** nur noch Textdateien (`Lieder/*.cho`, `Setlisten/*.txt`), keine
  Daten-JSON mehr. Transposition und Notiz stehen als Direktiven im Lied. Ältere Ablagen werden umgestellt.

## 1.13.1 – 16.11.2026

- Einstellungen: Die Version steht als eigener Bereich nach „Speicher“.

## 1.13.0 – 16.11.2026 · Versionsanzeige

- Die App zeigt ihre Version in den Einstellungen und als Hinweis am App-Namen.
- Anleitung „Liederbuch auf einer QNAP-NAS per WebDAV“ (`docs/webdav-qnap.md`).

## 1.12 – 16.11.2026

- **WebDAV mit einer `.cho`-Datei pro Lied:** auf dem Server lesbar und auch direkt bearbeitbar; Umbenennen und
  Löschen auf dem Server werden erkannt.

## 1.11 – 16.11.2026

- Dateien passend für Windows: Sync-Datei, Sicherung und geteilte Lieder eingerückt und mit Windows-Zeilenenden
  (CR LF), damit sie im Editor sauber aussehen.

## 1.10 – 15.11.2026

- **Harp-Tabs importieren**, auch Akkord- und Harp-Zeile übereinander. Akkorde und Harp-Tabs wahlweise in
  **einer oder zwei Zeilen**.
- **Lesezeichen „Ins Liederbuch“:** Lieder direkt von Ultimate Guitar übernehmen, mit Titel, Interpret, Capo,
  Tonart und Tempo.
- Editor: Knopf **„Tab“** für Gitarren-Tabs und eine **Übersicht der ChordPro-Syntax** („?“).

## 1.9 – 14.11.2026

- Schriftart und -größe in der Druckvorschau einstellbar – nur für den Druck.

## 1.8 – 14.11.2026

- **Mundharmonika-Tabs** (`[4] [-4] [-3']`); Mundharmonika- und Gitarren-Tabs getrennt ausblendbar.

## 1.7 – 14.11.2026

- Liederbuch über **WebDAV** abgleichen (Nextcloud, QNAP u. a.).

## 1.0 – 1.6 – 14.11.2026 · Grundversion

- **Liederbuch als PWA:** ChordPro-Editor mit Vorschau, Transponieren, Import von Akkorden-über-Text,
  Speicherung im Browser, offline nutzbar, als App installierbar.
- **Oberfläche:** neues Design, Dunkelmodus, Handy-Ansicht, Kontextmenüs per Rechtsklick und langem Drücken.
- **Liedinfo-Formular:** Titel, Interpret, Tonart, Capo, Takt, Tempo; Tags, private Notizen, Papierkorb.
- **Wiederholungen** (`2×`) mit Klammer für Zeile, Zeilengruppe oder Abschnitt.
- **Spielmodus:** Vollbild, automatisches Scrollen, Fußpedal, Nachtmodus, zwei Spalten mit seitenweisem Blättern.
- **Setlisten:** Reihenfolge, Notiz und Transposition pro Eintrag, spielen, drucken, abgleichen.
- **Griffbilder und Capo-Hilfe**, Filter „Was kann ich spielen?“, Zoom der Vorschau, Metronom, Lied teilen.
- **Einfügen:** Titel/Interpret erkennen, mehrere Lieder auf einmal, Strg+V überall.
- **Druck:** Auswahl, Deckblatt, Inhaltsverzeichnis, ein-/zweispaltig, A4/A5/Letter.
- **Cloud-Sync über Google Drive** und gemeinsame Liederbücher; Bitte an den Browser, die Lieder dauerhaft zu speichern.
