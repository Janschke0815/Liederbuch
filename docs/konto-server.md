# Eigener Kontoserver

Mit einem eigenen Server melden sich alle mit **Name und Passwort** an und gleichen ihre Geräte ab – ohne Google oder
Dropbox. Der Server besteht aus zwei Teilen in einem Programm (Ordner `server/`): den Konten und dem Relay von
[Evolu](https://evolu.dev), das die verschlüsselten Lieder weitergibt.

**Was der Server sieht:** Anmeldenamen, IP-Adressen, Zeitpunkte und Datenmengen. **Was er nicht sieht:** Passwörter,
Lieder, Setlisten und Namen der Liederbücher.

> **Zurzeit nicht nötig:** Die App meldet mit 12 Wörtern an und gleicht über das kostenlose Relay von Evolu ab. Name und
> Passwort sind ausgeblendet. Diese Anleitung gilt erst, wenn du sie einschalten willst (Schritt 3).

## Was du brauchst

- Einen Rechner mit Linux und Docker, der immer läuft (z. B. die NAS mit *Container Station*). Unter Windows startet das
  Relay nicht direkt, dort geht es nur in Docker.
- Eine Adresse mit gültigem HTTPS-Zertifikat. Der Caddy-Container aus [webdav-qnap.md](webdav-qnap.md) genügt.

## 1. Server starten

1. Den Ordner `server/` auf die NAS kopieren, z. B. nach `Container/liederbuch-konto` (ohne `node_modules`).
2. Darin eine Datei `.env` anlegen. Nur wer den Code kennt, kann ein Konto anlegen:

   ```
   SIGNUP_CODE=ein-langer-einladungscode
   ```
3. In `docker-compose.yml` bei `ALLOWED_ORIGINS` die Adresse eintragen, unter der die App läuft (mehrere mit Komma).
4. Im Ordner starten:

   ```
   docker compose up -d
   ```

Im Heimnetz antwortet dann `http://NAS-ADRESSE:4100/health` mit `{"ok":true}`. Port 4100 **nicht** in der FRITZ!Box
freigeben – nach außen geht alles über Caddy.

## 2. Über Caddy erreichbar machen

Im vorhandenen `Caddyfile` vor dem letzten `handle { … }` einfügen und Caddy neu starten:

```caddyfile
	handle_path /konto/* {
		reverse_proxy 192.168.x.y:4100
	}
```

Die Adresse des Kontoservers lautet dann `https://DEIN-NAS.myqnapcloud.com/konto` (mit Port, falls nötig, z. B. `:8443`).
WebSocket-Verbindungen reicht Caddy von selbst weiter.

## 3. In der App einschalten

In `src/sync/config.js` bei `ACCOUNT_SERVER` die Adresse eintragen und die App neu bauen. Danach zeigt *Cloud → Abgleichen über →
Direkt-Abgleich* zusätzlich *Anmelden* und *Konto anlegen* (Name, Passwort, Einladungscode). Zum Ausprobieren auf nur einem Gerät
genügt in der Browser-Konsole `localStorage.setItem('accountServer', 'https://…')` und Neuladen.

**Wer schon 12 Wörter nutzt,** bleibt damit angemeldet. Zum Wechsel: abmelden, *Konto anlegen*, die Liederbücher wieder
verbinden. Die Lieder liegen auf dem Gerät und werden dabei in das neue Konto übertragen, das eigene 12 Wörter bekommt.

## Einstellungen

| Variable | Standard | Bedeutung |
|---|---|---|
| `SIGNUP_CODE` | leer | Einladungscode für neue Konten; leer = jeder darf eins anlegen (nur beim Start ohne Docker möglich) |
| `MAX_ACCOUNT_MB` | 50 | Speicher je Konto. Auch alte Fassungen zählen: Evolu bewahrt den Verlauf auf |
| `ALLOWED_ORIGINS` | leer (alle) | Adressen der App |
| `TRUST_PROXY` | aus | `1` hinter dem eigenen Proxy, damit die Bremse gegen Passwortraten je Besucher zählt |
| `DATA_DIR`, `PORT` | `./data`, 4100 | Ablage und Port |

## Sichern, aktualisieren, vergessen

- **Sichern:** Container anhalten, Ordner `data` kopieren (`accounts.db` und `evolu-relay.db`). Geht `accounts.db` verloren,
  bleiben die Lieder auf den Geräten; die Konten muss man neu anlegen.
- **Aktualisieren:** Ordner `server/` ersetzen (`data` und `.env` behalten), Container neu starten.
- **Passwort vergessen:** *Anmelden → Passwort vergessen?* mit den 12 Wörtern. Auch der Betreiber kann es nicht zurücksetzen.
- **Konto löschen:** in der App; das entfernt auch die Lieder vom Server. Bereits angemeldete Geräte behalten ihre Lieder.
- **Verlorenes Gerät:** Ein neues Passwort sperrt ein angemeldetes Gerät **nicht** aus, denn dort liegen die 12 Wörter. Dann
  das Konto löschen und ein neues anlegen.
