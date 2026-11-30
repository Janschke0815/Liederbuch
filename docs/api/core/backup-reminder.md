# `src/core/backup-reminder.js`

[← Übersicht](../README.md)

Erinnerung an eine Sicherung: Wer ohne Cloud-Abgleich arbeitet, hat seine Lieder nur in diesem Browser – geht der verloren (neues Handy, Browserdaten gelöscht), sind sie weg. Reine Funktion.

**Benutzt von:** [`app.js`](../app.md)

## Exportiert

### `backupDue({ songs, synced, readOnly = false, lastBackup = '', lastReminder = '', now = Date.now()`

Ist eine Erinnerung fällig?

| Parameter | Typ | Bedeutung |
|---|---|---|
| `` | `{songs: {createdAt?: string, updatedAt?: string}[], synced: boolean, readOnly?: boolean` | lastBackup?: string, lastReminder?: string, now?: number}} p songs: eigene Lieder (ohne Beispiellied); lastBackup/lastReminder: ISO-Zeitpunkte |

**Rückgabe:** `boolean` ja, wenn ohne Abgleich, mind. 3 Lieder, seit 30 Tagen keine Sicherung (bzw. noch nie und das älteste Lied ist mind. 7 Tage alt), etwas seit der letzten Sicherung geändert und die letzte Erinnerung mind. 14 Tage her ist
