// Google-Zugangsdaten für Google Drive (Einrichtung: docs/google-einrichtung.md).
// Hier eingetragen gelten sie für alle Geräte und alle Mitglieder – niemand muss etwas eintragen,
// nur „Mit Google anmelden“. Keiner dieser Werte ist geheim (stehen bei jeder Web-App im Code);
// ein Client-Secret wird nicht gebraucht und gehört nicht hierher. Leer: im Cloud-Dialog unter
// „Google-Einrichtung“ pro Gerät eintragbar.
export const GOOGLE_CLIENT_ID = '307242381251-2k2ifpsp04aiomdtd51v922ljdseo8hi.apps.googleusercontent.com'; // OAuth-Client-ID (Webanwendung)
export const GOOGLE_API_KEY = 'AIzaSyAvJSJFxzI0AGxhkVWzhhk7wbCYeTcFQiw'; // API-Schlüssel, nur für die Dateiauswahl (Einladung öffnen)
export const GOOGLE_APP_ID = '307242381251'; // Projektnummer des Google-Cloud-Projekts
// Adressen, die beim OAuth-Client unter „Autorisierte Weiterleitungs-URIs“ eingetragen sind. Nur dort
// erneuert die App eine abgelaufene Anmeldung von selbst (Weiterleitung zu Google und zurück) – sonst
// landet man bei Google auf „Fehler 400: redirect_uri_mismatch“. Andere Adressen: einmal im Cloud-Dialog
// unter „Google-Einrichtung“ → „Weiterleitung testen“.
// Leer, bis bestätigt ist, dass die Adresse bei Google eingetragen ist (2.14.5 landete sonst auf dem Fehler).
export const GOOGLE_REDIRECT_URIS = [];

// Dropbox (siehe README, „Dropbox einrichten“): App-Schlüssel einer Dropbox-App mit Zugriff „App folder“.
// Ebenfalls nicht geheim; alternativ im Cloud-Dialog unter „Dropbox-Einrichtung“ pro Gerät eintragen.
export const DROPBOX_APP_KEY = '';

// Eigenes Konto: Leer melden sich alle nur mit 12 Wörtern an (über FREE_RELAY). Steht hier die Adresse eines
// Kontoservers (docs/konto-server.md), z. B. 'https://konto.example.de', bietet die App zusätzlich Name + Passwort an.
export const ACCOUNT_SERVER = '';
// Kostenloses Relay von Evolu, wenn kein Kontoserver genutzt wird (Anmeldung dann nur mit 12 Wörtern). Laut Evolu
// zum Testen gedacht, alte Daten können dort gelöscht werden – die Lieder liegen immer auch auf den Geräten.
export const FREE_RELAY = 'wss://free.evoluhq.com/';
