# `src/formats/ug-bookmarklet.js`

[← Übersicht](../README.md)

Lesezeichen „Ins Liederbuch“ (Bookmarklet): läuft auf der Ultimate-Guitar-Seite, die man gerade selbst ansieht, liest Titel, Interpret, Capo, Tonart, Stimmung, Tempo und den Liedtext aus und öffnet das Liederbuch mit dem Einfügen-Dialog (Daten in der Adresse hinter #ug=, sie gehen an keinen Server). Es wird nichts automatisch abgerufen – wie Kopieren und Einfügen, nur ohne Handarbeit.

Ist die App am PC installiert, kann das Lesezeichen sie statt eines Browser-Tabs öffnen: über die eigene Adressart web+liederbuch: (protocol_handlers im Manifest) – die App bekommt dann ./?link=web%2Bliederbuch%3Aug%3D… und liest die Daten daraus (ugHashFromLink).

Das Lesezeichen selbst sammelt nur Rohdaten; die Umwandlung in Einfügetext passiert hier in der App (ugDataToText). So wirken Verbesserungen sofort, ohne das Lesezeichen neu anzulegen.

**Benutzt von:** [`ui/paste.js`](../ui/paste.md)

## Exportiert

### `APP_PROTOCOL`

`= 'web+liederbuch'`

Eigene Adressart der installierten App (Manifest: protocol_handlers).

### `bookmarkletHref(appUrl, { installedApp = false } = {})`

Adresse "javascript:…" für das Lesezeichen, das die App unter appUrl öffnet.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `appUrl` | `string` |  |
| `[opts]` | `{ installedApp?: boolean }` | installedApp: die installierte App öffnen (PC, Chrome/Edge) |

### `readUgHash(hash)`

Daten aus der Adresse (#ug=…) lesen; null, wenn keine oder unbrauchbar.

### `ugHashFromLink(href)`

Start über die eigene Adressart: aus ?link=web%2Bliederbuch%3Aug%3D… wird "#ug=…" (für readUgHash);
null, wenn die Adresse keinen solchen Link trägt.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `href` | `string` | Adresse, mit der die App geöffnet wurde |

### `stripUgMarkup(content)`

Ultimate-Guitar-Markierungen entfernen: [tab]…[/tab] weg, [ch]C[/ch] -> C. Normalerweise
steht eine Akkordzeile über dem Text; stehen Akkorde mitten im Text, wird daraus ebenfalls
eine Akkordzeile darüber.

### `titleFromPage(pageTitle)`

Titel und Interpret aus dem Seitentitel anderer Seiten, z. B. harptabs.com:
„Heart Of Gold (w/lyrics & chords) by Neil Young · Harptabs“ -> {title: 'Heart Of Gold', artist: 'Neil Young'}.
Zusätze wie „(w/lyrics & chords)“ oder „(Full Song)“ fallen weg.

**Rückgabe:** `{title: string, artist: string} | null`

### `ugDataToText(d)`

Rohdaten des Lesezeichens -> Text für den Einfügen-Dialog (mit Kopfzeilen für Titel usw.).

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `liederbuchBookmarklet(app, proto)` – Läuft als Lesezeichen auf der fremden Seite. Muss für sich allein lauffähig sein (wird als
- `inlineToChordLine(line)` – Zeile mit Akkorden mitten im Text -> Akkordzeile über der Textzeile (gleiche Spalten).
