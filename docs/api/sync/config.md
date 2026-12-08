# `src/sync/config.js`

[← Übersicht](../README.md)

Google-Zugangsdaten für Google Drive (Einrichtung: docs/google-einrichtung.md). Hier eingetragen gelten sie für alle Geräte und alle Mitglieder – niemand muss etwas eintragen, nur „Mit Google anmelden“. Keiner dieser Werte ist geheim (stehen bei jeder Web-App im Code); ein Client-Secret wird nicht gebraucht und gehört nicht hierher. Leer: im Cloud-Dialog unter „Google-Einrichtung“ pro Gerät eintragbar.

**Benutzt von:** [`sync-ui.js`](../sync-ui.md)

## Exportiert

### `GOOGLE_CLIENT_ID`

`= '307242381251-2k2ifpsp04aiomdtd51v922ljdseo8hi.apps.googleusercontent.com'`

Google-Zugangsdaten für Google Drive (Einrichtung: docs/google-einrichtung.md).
Hier eingetragen gelten sie für alle Geräte und alle Mitglieder – niemand muss etwas eintragen,
nur „Mit Google anmelden“. Keiner dieser Werte ist geheim (stehen bei jeder Web-App im Code);
ein Client-Secret wird nicht gebraucht und gehört nicht hierher. Leer: im Cloud-Dialog unter
„Google-Einrichtung“ pro Gerät eintragbar.

### `GOOGLE_API_KEY`

`= 'AIzaSyAvJSJFxzI0AGxhkVWzhhk7wbCYeTcFQiw'`

API-Schlüssel, nur für die Dateiauswahl (Einladung öffnen)

### `GOOGLE_APP_ID`

`= '307242381251'`

Projektnummer des Google-Cloud-Projekts

### `GOOGLE_REDIRECT_URIS`

`= []`

Adressen, die beim OAuth-Client unter „Autorisierte Weiterleitungs-URIs“ eingetragen sind. Nur dort
erneuert die App eine abgelaufene Anmeldung von selbst (Weiterleitung zu Google und zurück) – sonst
landet man bei Google auf „Fehler 400: redirect_uri_mismatch“. Andere Adressen: einmal im Cloud-Dialog
unter „Google-Einrichtung“ → „Weiterleitung testen“.
Leer, bis bestätigt ist, dass die Adresse bei Google eingetragen ist (2.14.5 landete sonst auf dem Fehler).

### `DROPBOX_APP_KEY`

`= ''`

Dropbox (siehe README, „Dropbox einrichten“): App-Schlüssel einer Dropbox-App mit Zugriff „App folder“.
Ebenfalls nicht geheim; alternativ im Cloud-Dialog unter „Dropbox-Einrichtung“ pro Gerät eintragen.
