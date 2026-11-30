// Erinnerung an eine Sicherung: Wer ohne Cloud-Abgleich arbeitet, hat seine Lieder nur in diesem
// Browser – geht der verloren (neues Handy, Browserdaten gelöscht), sind sie weg. Reine Funktion.

const DAY = 24 * 60 * 60 * 1000;

/**
 * Ist eine Erinnerung fällig?
 * @param {{songs: {createdAt?: string, updatedAt?: string}[], synced: boolean, readOnly?: boolean,
 *          lastBackup?: string, lastReminder?: string, now?: number}} p
 *   songs: eigene Lieder (ohne Beispiellied); lastBackup/lastReminder: ISO-Zeitpunkte
 * @returns {boolean}  ja, wenn ohne Abgleich, mind. 3 Lieder, seit 30 Tagen keine Sicherung (bzw. noch nie und
 *   das älteste Lied ist mind. 7 Tage alt), etwas seit der letzten Sicherung geändert und die letzte
 *   Erinnerung mind. 14 Tage her ist
 */
export function backupDue({ songs, synced, readOnly = false, lastBackup = '', lastReminder = '', now = Date.now() }) {
  if (synced || readOnly || songs.length < 3) return false;
  if (lastReminder && now - Date.parse(lastReminder) < 14 * DAY) return false;
  const time = (s) => Date.parse(s.updatedAt || s.createdAt || '') || 0;
  if (lastBackup) {
    const since = Date.parse(lastBackup);
    return now - since >= 30 * DAY && songs.some((s) => time(s) > since);
  }
  const oldest = Math.min(...songs.map((s) => Date.parse(s.createdAt || '') || now));
  return now - oldest >= 7 * DAY;
}
