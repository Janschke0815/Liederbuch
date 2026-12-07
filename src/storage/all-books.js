// Gesamtansicht „Alle Liederbücher“: ein Speicher, der die Lieder aller Liederbücher zusammen liefert.
// Er hat dieselbe kleine Schnittstelle wie openIdbStore (getAll, get, put …), deshalb arbeiten
// SongRepository, Liste, Suche, Vorschau, Spielmodus und Druck damit wie mit einem einzelnen Buch.
//
// Lied-IDs bekommen das Buch davor („band~<id>“), denn dasselbe Lied kann in zwei Büchern mit derselben ID
// liegen (z. B. nach „Lieder übernehmen“). Jedes Lied trägt bookId und bookName. Schreiben (Transposition,
// Notiz) geht in die Datenbank seines Buchs – wie eine Änderung offline; der Abgleich nimmt sie mit, sobald
// das Buch wieder geöffnet ist. Anlegen und Löschen gibt es hier nicht (die Ansicht ist nur zum Lesen).

import { openIdbStore } from './stores.js';

const SEP = '~';

/**
 * ID eines Liedes in der Gesamtansicht.
 * @param {string} bookId
 * @param {string} songId
 */
export const allBooksId = (bookId, songId) => `${bookId}${SEP}${songId}`;

/**
 * Buch und ursprüngliche ID aus einer ID der Gesamtansicht.
 * @param {string} id
 * @returns {{bookId: string, songId: string}|null}  null, wenn die ID kein Buch enthält
 */
export function splitAllBooksId(id) {
  const i = String(id).indexOf(SEP);
  return i > 0 ? { bookId: id.slice(0, i), songId: id.slice(i + 1) } : null;
}

/**
 * Speicher über die Lieder aller Liederbücher.
 * @param {{id: string, name: string, dbName: string}[]} books  aus listBooks() – die Reihenfolge zählt
 * @param {(dbName: string) => Promise<object>} [open]  Datenbank eines Buchs öffnen (Tests: Speicher im RAM)
 * @returns {Promise<object>} Store mit getAll, get, put, putMany, delete, clear, close
 */
export async function openAllBooksStore(books, open = (dbName) => openIdbStore(dbName)) {
  const parts = await Promise.all(books.map(async (book, index) => ({ book, index, store: await open(book.dbName) })));
  const byId = new Map(parts.map((p) => [p.book.id, p]));
  const tag = (p, rec) => rec && { ...rec, id: allBooksId(p.book.id, rec.id), bookId: p.book.id, bookName: p.book.name, bookIndex: p.index };
  const partOf = (id) => {
    const s = splitAllBooksId(id);
    const p = s && byId.get(s.bookId);
    if (!p) throw new Error('Dieses Lied gehört zu keinem Liederbuch – in der Gesamtansicht lässt sich nichts anlegen.');
    return { p, songId: s.songId };
  };
  // eigene Felder der Gesamtansicht nicht ins Buch schreiben
  const untag = (rec, songId) => {
    const { bookId, bookName, bookIndex, ...rest } = rec;
    return { ...rest, id: songId };
  };
  const put = async (rec) => {
    const { p, songId } = partOf(rec.id);
    await p.store.put(untag(rec, songId));
  };
  return {
    async getAll() {
      const lists = await Promise.all(parts.map(async (p) => (await p.store.getAll()).map((r) => tag(p, r))));
      return lists.flat();
    },
    async get(id) {
      const s = splitAllBooksId(id);
      const p = s && byId.get(s.bookId);
      return p ? tag(p, await p.store.get(s.songId)) : undefined;
    },
    put,
    async putMany(recs) {
      for (const r of recs) await put(r);
    },
    async delete() {
      throw new Error('In der Gesamtansicht lässt sich nichts löschen.');
    },
    async clear() {
      throw new Error('In der Gesamtansicht lässt sich nichts löschen.');
    },
    close() {
      for (const p of parts) p.store.close?.();
    },
  };
}
