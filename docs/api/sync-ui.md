# `src/sync-ui.js`

[← Übersicht](README.md)

Cloud: Knopf in der Kopfleiste, Dialog (verbinden, Mitglieder, einladen), Abgleich des geöffneten Liederbuchs und die Leiste „nur lesen“. Die Liederbücher selbst (Auswahl oben, Verwaltung, Neues Liederbuch) stehen in books-ui.js; setupSync richtet beides ein.

Google Drive: Anmeldung mit google-auth.js (Fenster, auf iPhone/iPad per Weiterleitung), Speichern mit google-drive.js. Einladung per E-Mail mit Link <App>#drive=<Datei-ID>: Wer ihn öffnet, meldet sich an, bestätigt die Datei in der Google-Dateiauswahl und hat das Liederbuch – mit Leserechten nur zum Lesen (Google verweigert dann das Schreiben, die App sperrt das Bearbeiten).

Mehrere Liederbücher (ab 2.2): Jedes hat seinen eigenen Speicherort und sein eigenes Konto. Alle Einstellungen und Anmeldungen des geöffneten Buchs liegen unter bookKey(book, …); abgeglichen wird nur das geöffnete Liederbuch.

**Benutzt:** [`account-ui.js`](account-ui.md), [`books-ui.js`](books-ui.md), [`books.js`](books.md), [`core/share-url.js`](core/share-url.md), [`formats/abo.js`](formats/abo.md), [`i18n/index.js`](i18n/index.md), [`prefs.js`](prefs.md), [`storage/stores.js`](storage/stores.md), [`sync/account-provider.js`](sync/account-provider.md), [`sync/book-name.js`](sync/book-name.md), [`sync/book-settings.js`](sync/book-settings.md), [`sync/config.js`](sync/config.md), [`sync/dropbox.js`](sync/dropbox.md), [`sync/google-auth.js`](sync/google-auth.md), [`sync/google-drive.js`](sync/google-drive.md), [`sync/invite-box.js`](sync/invite-box.md), [`sync/sync-engine.js`](sync/sync-engine.md), [`sync/webdav.js`](sync/webdav.md), [`ui/dom.js`](ui/dom.md)  
**Benutzt von:** [`app.js`](app.md)

## Exportiert

### `setupSync({ repo, extra = [], versions = null, onConflict, book, beforeSync, beforeConnect, beforeSwitch, toast, leaveAbo, refreshAbo, openSubscribe })`

Cloud-Dialog und Abgleich einrichten (Google Drive, eigenes Konto, Dropbox oder WebDAV, gemeinsame Liederbücher).

| Parameter | Typ | Bedeutung |
|---|---|---|
| `{{repo, book, versions?: object, onConflict?: (ids: string[]) => void, beforeSync: () => Promise<void>, beforeConnect?: () => Promise<void>,` |  | beforeSwitch: () => Promise<void>, toast: Function, leaveAbo?: (entry: object) => Promise<boolean>, refreshAbo?: (o: {quiet: boolean}) => Promise<void>, openSubscribe?: () => void}} opts leaveAbo/refreshAbo/openSubscribe: Abo beenden, aktualisieren, hinzufügen (aus ui/abo.js) |
