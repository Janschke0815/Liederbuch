// Gemeinsamer Stand und frühere Fassungen der Lieder – nur auf diesem Gerät, in einer eigenen kleinen
// Datenbank je Liederbuch. Die Cloud-Datei bleibt, wie sie ist; Geräte mit älterer App stört das nicht.
//
// Je Lied ein Eintrag: { id, base, versions }
//   base      zuletzt abgeglichener Stand: { hash, updatedAt, mine } – daran erkennt der Abgleich, wer seitdem
//             etwas geändert hat (sync-engine.js, mergeRecords). mine: Dieser Stand kam von diesem Gerät.
//   versions  beim Abgleich oder Wiederherstellen ersetzte Fassungen, neueste zuerst (höchstens MAX_VERSIONS):
//             Lied-Felder + { hash, savedAt, conflict }

import { slimRecord } from '../storage/repository.js';
import { upgradeSongText } from '../storage/upgrade.js';

export const MAX_VERSIONS = 20;
/** Tippt jemand anderes gerade, kommt alle paar Sekunden eine Fassung: davon reicht der Stand vor der ersten. */
const BURST_MS = 10 * 60 * 1000;

/** Kurzer Hash eines Textes (cyrb53) – nur zum Wiedererkennen, nicht für Sicherheit. */
function hashText(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * Inhalt eines Liedes zum Vergleichen – ohne Zeitstempel. Automatisch umgestellte Schreibweisen
 * (storage/upgrade.js) zählen nicht als Änderung. Alle gelöschten Lieder gelten als gleich.
 * @param {object} r  Datensatz (lokal oder aus der Cloud)
 * @returns {string}
 */
export function fingerprint(r) {
  if (r.deletedAt) return 'deleted';
  const text = upgradeSongText(String(r.chordpro ?? '').replace(/\r\n?/g, '\n'));
  return hashText(JSON.stringify([text, Number(r.transpose) || 0, r.accidentals || 'auto', r.note || '']));
}

/** Gemeinsamer Stand und frühere Fassungen eines Liederbuchs. */
export class SongVersions {
  #open;
  #store = null;
  #queue = Promise.resolve();

  /**
   * @param {() => Promise<object>} open  öffnet den Speicher (storage/stores.js) – erst beim ersten Zugriff
   * @param {{now?: () => string}} [opts]
   */
  constructor(open, { now = () => new Date().toISOString() } = {}) {
    this.#open = open;
    this.now = now;
  }

  // nacheinander, damit sich zwei Änderungen am selben Eintrag nicht überschreiben
  #run(fn) {
    const run = this.#queue.then(async () => {
      this.#store ??= await this.#open();
      return fn(this.#store);
    });
    this.#queue = run.catch(() => {});
    return run;
  }

  /**
   * Zuletzt abgeglichener Stand aller Lieder.
   * @returns {Promise<Map<string, {hash: string, updatedAt: string, mine: boolean}>>}
   */
  bases() {
    return this.#run(async (store) => new Map((await store.getAll()).filter((e) => e.base).map((e) => [e.id, e.base])));
  }

  /**
   * Nach einem erfolgreichen Abgleich: diese Fassungen haben jetzt Cloud und Gerät gemeinsam.
   * Endgültig gelöschte Lieder verlieren auch ihre früheren Fassungen.
   * @param {object[]} records  alle zusammengeführten Lieder
   * @param {Set<string>} mine  IDs, deren Fassung von diesem Gerät kam
   */
  setBases(records, mine) {
    return this.#run(async (store) => {
      const known = new Map((await store.getAll()).map((e) => [e.id, e]));
      const toPut = [];
      for (const r of records) {
        const old = known.get(r.id);
        const hash = fingerprint(r);
        const same = old?.base?.hash === hash;
        const purged = Boolean(r.deletedAt && r.chordpro === '' && old?.versions?.length);
        if (same && old.base.updatedAt === r.updatedAt && !purged) continue;
        toPut.push({
          id: r.id,
          base: { hash, updatedAt: r.updatedAt, mine: same ? old.base.mine : mine.has(r.id) },
          versions: purged ? [] : old?.versions || [],
        });
      }
      if (toPut.length) await store.putMany(toPut);
    });
  }

  /**
   * Ersetzte Fassungen aufheben. Gelöschte, leere und schon aufgehobene werden übergangen.
   * @param {{record: object, conflict?: boolean, keep?: boolean}[]} items  keep: auch dann aufheben, wenn
   *   gerade erst eine Fassung dazukam (eigene oder noch nicht abgeglichene Änderung)
   * @returns {Promise<string[]>}  IDs der neu aufgehobenen Fassungen, die ein Konflikt waren
   */
  add(items) {
    return this.#run(async (store) => {
      const conflicts = [];
      const savedAt = this.now();
      for (const { record, conflict = false, keep = false } of items) {
        if (record.deletedAt || !record.chordpro) continue;
        const entry = (await store.get(record.id)) || { id: record.id, base: null, versions: [] };
        const hash = fingerprint(record);
        if (entry.versions.some((v) => v.hash === hash)) continue;
        const last = entry.versions[0];
        if (!keep && !conflict && last && Date.parse(savedAt) - Date.parse(last.savedAt) < BURST_MS) continue;
        entry.versions = [{ ...slimRecord(record), hash, savedAt, conflict }, ...entry.versions].slice(0, MAX_VERSIONS);
        await store.put(entry);
        if (conflict) conflicts.push(record.id);
      }
      return conflicts;
    });
  }

  /**
   * Frühere Fassungen eines Liedes, neueste zuerst.
   * @param {string} id
   * @returns {Promise<object[]>}
   */
  list(id) {
    return this.#run(async (store) => (await store.get(id))?.versions || []);
  }

  /**
   * Alle Lieder mit früheren Fassungen, zuletzt ersetzte zuerst.
   * @returns {Promise<{id: string, versions: object[]}[]>}
   */
  all() {
    return this.#run(async (store) => (await store.getAll())
      .filter((e) => e.versions?.length)
      .map(({ id, versions }) => ({ id, versions }))
      .sort((a, b) => (a.versions[0].savedAt < b.versions[0].savedAt ? 1 : -1)));
  }

  /** Frühere Fassungen eines Liedes vergessen (Lied endgültig gelöscht). */
  forget(id) {
    return this.#run(async (store) => {
      const entry = await store.get(id);
      if (entry?.versions?.length) await store.put({ ...entry, versions: [] });
    });
  }
}
