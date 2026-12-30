# `src/sync/account.js`

[← Übersicht](../README.md)

Eigenes Konto für die App: Anmelden mit Name und Passwort am Kontoserver (Ordner server/), ohne dass der Server Passwort oder Lieder erfährt.

Alles hängt an 12 Wörtern (dem Evolu-Schlüssel): Damit sind die Lieder verschlüsselt. Der Server bewahrt die Wörter nur verschlüsselt auf. Aus dem Passwort entstehen hier im Browser zwei Schlüssel (PBKDF2 + HKDF):

```text
  auth      weist die Anmeldung nach (geht an den Server, der nur die Prüfsumme speichert)
  wrapKey   ver- und entschlüsselt die 12 Wörter (verlässt das Gerät nie)
```

Passwort vergessen: Aus den 12 Wörtern entsteht ein Nachweis (recovery), mit dem man ein neues setzen darf.

Ohne Kontoserver genügen die 12 Wörter allein; abgeglichen wird dann über das kostenlose Evolu-Relay.

**Benutzt:** [`i18n/index.js`](../i18n/index.md), [`sync/config.js`](config.md)  
**Benutzt von:** [`account-ui.js`](../account-ui.md)

## Exportiert

### `MIN_PASSWORD`

`= 10`

### `class AccountError extends Error`

Fehler vom Kontoserver; code: Kennung (login, taken, name, code, recovery, wait, …).

#### `new AccountError(code)`

### `normalizeName(name)`

Anmeldename vereinheitlichen; null, wenn er nicht erlaubt ist (3–40 Buchstaben, Ziffern, . _ -).

### `normalizeWords(words)`

Eingegebene Wörter vereinheitlichen (Großschreibung, Zeilenumbrüche, Kommas, Nummern davor).

### `normalizeServer(input)`

Adresse des Kontoservers vereinheitlichen („konto.example.de“ -> „https://konto.example.de“).

**Rückgabe:** `string|null` ohne / am Ende; null, wenn sie ungültig oder unverschlüsselt ist (http nur auf diesem Gerät)

### `relayUrl(server)`

Adresse des Relays: beim Kontoserver unter /relay, ohne Server das kostenlose von Evolu.

### `class AccountClient`

Verbindung zum Kontoserver. Alle Methoden werfen AccountError mit verständlicher Meldung.

#### `new AccountClient(server, { fetch: f = (...a)`

| Parameter | Typ | Bedeutung |
|---|---|---|
| `server` | `string` | Adresse aus normalizeServer() |
| `[opts]` | `{fetch?: typeof fetch, iterations?: number}` |  |

#### `async register({ name, password, words, owner, code = '' })`

Konto anlegen.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `entry` | `{name: string, password: string, words: string, owner: string, code?: string}` | words: die 12 Wörter; owner: Evolu-Kennung dazu; code: Einladungscode, falls der Server einen verlangt |

#### `async login(name, password)`

Anmelden. @returns {Promise<string>} die 12 Wörter

#### `async changePassword(name, oldPassword, newPassword)`

Passwort ändern.

#### `async reset(name, words, newPassword)`

Passwort vergessen: mit den 12 Wörtern ein neues setzen.

#### `async remove(name, password)`

Konto samt Liedern auf dem Server löschen.

## Intern

Nicht exportiert – nur innerhalb des Moduls benutzt.

- `messageFor(code)`
- `async hkdf(secret, info)`
- `async deriveKeys(password, salt, iterations)` – Aus dem Passwort: Nachweis für den Server (auth) und Schlüssel für die 12 Wörter (wrapKey).
- `async wrap(key, words)`
- `async unwrap(key, wrapped)`
