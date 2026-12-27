# `src/core/share-url.js`

[← Übersicht](../README.md)

Adresse der App für Links, die andere öffnen sollen (Live-Modus, Abo, Einladung). Läuft die App nur auf diesem Rechner oder im Heimnetz (localhost, 192.168.…), käme dort sonst niemand von außen hin – dann führt der Link zur öffentlichen App. Reine Funktionen.

**Benutzt von:** [`live-ui.js`](../live-ui.md), [`sync-ui.js`](../sync-ui.md), [`ui/publish.js`](../ui/publish.md)

## Exportiert

### `PUBLIC_APP_URL`

`= 'https:`

Die öffentliche App.

### `isLocalHost(host)`

Ist der Rechnername nur lokal erreichbar (dieser Rechner oder Heimnetz)?

| Parameter | Typ | Bedeutung |
|---|---|---|
| `host` | `string` | location.hostname |

### `shareUrl(href = location.href)`

Adresse der App zum Weitergeben, ohne index.html, Suchteil und Anker.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `[href]` | `string` | Adresse, unter der die App gerade läuft |

**Rückgabe:** `string`
