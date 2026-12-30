// Speicherort „Direkt-Abgleich“ für die Sync-Engine: Jeder Datensatz (Lied, Setliste, Buchname) ist eine Zeile in
// der verschlüsselten Evolu-Datenbank des Kontos. Alle Liederbücher eines Kontos liegen in derselben Datenbank
// und unterscheiden sich in der Spalte „book“. Das Übertragen übernimmt Evolu (evolu-db.js).

import { ConflictError, SYNC_FORMAT, SYNC_VERSION } from './sync-engine.js';

/** Datensatz zum Vergleichen: leere Felder zählen nicht (die App ergänzt sie beim Übernehmen, z. B. note: ''). */
const essence = (record) => JSON.stringify(record, (_, v) => (v === '' || v === null ? undefined : v));

/** Kennung eines Liederbuchs im Konto (auf allen Geräten gleich). */
export const accountBookKey = (book) => (book.own ? book.file : 'personal');

/**
 * Sync-Anbieter über einer Zeilen-Datenbank.
 * db: { ready() – wartet, bis der Stand des Relays da ist; rows() – [{book, kind, rec, data}];
 *       version – Zahl, die sich mit jeder Änderung ändert; put(rows) – schreibt und wartet auf das Relay }
 */
export class AccountProvider {
  /**
   * @param {{open: () => Promise<object>, bookKey: string}} opts  open: liefert die Datenbank (erst bei Bedarf geladen)
   */
  constructor({ open, bookKey }) {
    this.open = open;
    this.bookKey = bookKey;
  }

  /** Stand des Kontos für dieses Liederbuch (null: noch nichts da). */
  async read(knownVersion) {
    const db = await this.open();
    await db.ready();
    const { version } = db;
    if (knownVersion !== null && knownVersion === version) return { unchanged: true };
    const rows = db.rows().filter((r) => r.book === this.bookKey);
    if (!rows.length) return null;
    const data = { format: SYNC_FORMAT, version: SYNC_VERSION };
    for (const r of rows) (data[r.kind] ||= []).push(JSON.parse(r.data));
    return { data, version };
  }

  /** Geänderte Datensätze schreiben. */
  async write(data, expectedVersion) {
    const db = await this.open();
    const mine = db.rows().filter((r) => r.book === this.bookKey);
    if (expectedVersion === null ? mine.length : db.version !== expectedVersion) throw new ConflictError();
    const old = new Map(mine.map((r) => [`${r.kind} ${r.rec}`, essence(JSON.parse(r.data))]));
    const changed = [];
    for (const [kind, records] of Object.entries(data)) {
      if (!Array.isArray(records)) continue;
      for (const r of records) {
        if (old.get(`${kind} ${r.id}`) !== essence(r)) changed.push({ book: this.bookKey, kind, rec: r.id, data: JSON.stringify(r) });
      }
    }
    if (changed.length) await db.put(changed);
    return db.version;
  }

  /**
   * Alle Liederbücher im Konto mit Namen (für „auf diesem Gerät hinzufügen“).
   * @returns {Promise<{key: string, name: string}[]>}
   */
  async listBooks() {
    const db = await this.open();
    const books = new Map();
    for (const r of db.rows()) {
      if (!books.has(r.book)) books.set(r.book, '');
      if (r.kind === 'book') books.set(r.book, JSON.parse(r.data).name || '');
    }
    return [...books].map(([key, name]) => ({ key, name }));
  }

  /** Anmeldung gilt für alle Liederbücher – „Trennen“ eines Buchs meldet das Konto nicht ab. */
  signOut() {}
}
