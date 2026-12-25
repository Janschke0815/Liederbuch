// Abgleich-Datei eines Liederbuchs (Format liederbuch-sync, z. B. eine ältere Version aus Google Drive) mit
// dem jetzigen Stand vergleichen – um einzelne Lieder daraus zurückzuholen. Reine Funktionen, kein DOM.

import { t } from '../i18n/index.js';
import { slimRecord } from '../storage/repository.js';
import { upgradeSongText } from '../storage/upgrade.js';
import { fingerprint } from '../sync/song-versions.js';
import { SYNC_FORMAT, SYNC_VERSION } from '../sync/sync-engine.js';

/** Ist das der Inhalt einer Abgleich-Datei? */
export const isSyncFile = (data) => data?.format === SYNC_FORMAT;

/**
 * Was ist in der Datei anders als jetzt? Lieder, die es nur jetzt gibt, bleiben unerwähnt.
 * @param {object} data  Inhalt der Datei
 * @param {object[]} records  alle Lieder jetzt, auch gelöschte (repo.allRecords())
 * @returns {{bookName: string, foreign: boolean, same: number,
 *            items: {id: string, kind: 'changed'|'missing'|'trashed'|'revived', record: object, now: object|null}[]}}
 *   foreign: Die Datei hat kein einziges Lied mit diesem Liederbuch gemeinsam.
 *   kind: changed – anderer Inhalt; missing – gibt es hier nicht; trashed – hier inzwischen gelöscht;
 *   revived – war in der Datei gelöscht und ist jetzt wieder da
 */
export function compareSyncFile(data, records) {
  if (!isSyncFile(data) || !Array.isArray(data.songs)) throw new Error(t('storage.repository.keineGueltigeLiederbuchSicherung'));
  if (data.version > SYNC_VERSION) throw new Error(t('sync.sync-engine.dieCloudDateiStammt'));
  const here = new Map(records.map((r) => [r.id, r]));
  const items = [];
  let same = 0;
  let known = 0;
  for (const s of data.songs) {
    if (typeof s?.id !== 'string' || !s.id) continue;
    const now = here.get(s.id) || null;
    if (now) known++;
    if (s.deletedAt) {
      if (now && !now.deletedAt) items.push({ id: s.id, kind: 'revived', record: slimRecord(s), now });
      continue;
    }
    if (typeof s.chordpro !== 'string') continue;
    if (now && fingerprint(now) === fingerprint(s)) {
      same++;
      continue;
    }
    const record = slimRecord({ ...s, chordpro: upgradeSongText(s.chordpro.replace(/\r\n?/g, '\n')) });
    items.push({ id: s.id, kind: !now ? 'missing' : now.deletedAt ? 'trashed' : 'changed', record, now });
  }
  const bookName = String((Array.isArray(data.book) ? data.book : []).find((b) => b?.id === 'name')?.name || '');
  return { bookName, foreign: !known && records.length > 0 && data.songs.length > 0, same, items };
}
