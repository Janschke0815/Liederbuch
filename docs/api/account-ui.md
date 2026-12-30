# `src/account-ui.js`

[← Übersicht](README.md)

„Direkt-Abgleich“ (im Code: Konto, account) im Cloud-Dialog: anmelden mit 12 Wörtern, abmelden. Name und Passwort (anlegen, anmelden, vergessen, ändern, Konto löschen) erscheinen erst, wenn ein Kontoserver eingetragen ist (passwordLogin). Das Konto gilt für alle Liederbücher dieses Geräts; welche davon es abgleicht, entscheidet der Speicherort je Buch (sync-ui.js).

Verschlüsselung und Server: sync/account.js. Datenbank und Relay: sync/evolu-db.js (erst bei Bedarf geladen).

**Benutzt:** [`books.js`](books.md), [`i18n/index.js`](i18n/index.md), [`prefs.js`](prefs.md), [`sync/account.js`](sync/account.md), [`sync/book-settings.js`](sync/book-settings.md), [`sync/config.js`](sync/config.md), [`ui/dom.js`](ui/dom.md)  
**Benutzt von:** [`sync-ui.js`](sync-ui.md)

## Exportiert

### `setupAccount({ toast, onChange, onSignOut, reload })`

Konto-Bereich einrichten.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `opts` | `{toast: Function, onChange: () => void, onSignOut: () => void, reload: () => void}` | onChange: ein anderes Gerät hat etwas geändert; onSignOut: abgemeldet (Abgleich beenden); reload: Evolu braucht ein Neuladen der Seite |
