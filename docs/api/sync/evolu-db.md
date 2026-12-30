# `src/sync/evolu-db.js`

[← Übersicht](../README.md)

Verbindung zu Evolu (https://evolu.dev): verschlüsselte Datenbank im Browser, die sich über ein Relay mit den anderen Geräten abgleicht. Wird nur geladen, wenn jemand den Speicherort „Direkt-Abgleich“ nutzt (import() in sync-ui.js) – Evolu bringt eine eigene SQLite-Datenbank mit und ist entsprechend groß.

Die Lieder selbst bleiben wie bisher in der IndexedDB der App (SongRepository). Evolu ist nur der Weg zu den anderen Geräten; zusammengeführt wird weiter in sync-engine.js – mit früheren Fassungen und Konflikthinweis.

**Benutzt:** [`i18n/index.js`](../i18n/index.md)  

## Exportiert

### `newWords()`

Neue 12 Wörter (128 Bit Zufall).

### `validWords(words)`

Sind das gültige Wörter (richtige Wortliste und Prüfsumme)?

### `ownerIdOf(words)`

Öffentliche Kennung zu den Wörtern – unter ihr speichert das Relay die verschlüsselten Daten.

### `async openEvolu({ words, relay, onChange, reload = ()`

Datenbank eines Kontos öffnen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `opts` | `{words: string, relay: string, onChange?: () => void, reload?: () => void, onOneTab?: () => void, waitMs?: number}` | onChange: bei jeder Änderung; reload: Evolu braucht ein Neuladen (neue Version der App in einem anderen Tab); onOneTab: Browser kann Evolu nur in einem Tab |

**Rückgabe:** `Promise<EvoluDb>`

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `class EvoluDb` – Datenbank des Kontos, abgeglichen über ein Relay. Anlegen mit openEvolu().
