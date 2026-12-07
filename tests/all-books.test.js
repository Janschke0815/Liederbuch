import { describe, it, expect } from './runner.js';
import { ALL, activeBook, addBook, hasAllBooks, removeBook, setActiveBook } from '../src/books.js';
import { allBooksId, openAllBooksStore, splitAllBooksId } from '../src/storage/all-books.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { sortSongs } from '../src/core/song-list.js';

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

const song = (title, artist = '', text = '') => `{title: ${title}}\n{artist: ${artist}}\n${text}`;

/** Zwei Bücher mit Liedern (im RAM) und die Gesamtansicht darüber. */
async function twoBooks() {
  const stores = { a: createMemoryStore(), b: createMemoryStore() };
  let n = 0;
  const opts = { newId: () => `s${++n}` };
  const mine = new SongRepository(stores.a, opts);
  const band = new SongRepository(stores.b, opts);
  await mine.create(song('Wonderwall', 'Oasis', '[Em]Today is gonna be'));
  await mine.create(song('Kein schöner Land'));
  const gone = await mine.create(song('Gelöscht'));
  await mine.remove(gone.id);
  await band.create(song('Country Roads', 'John Denver', '[G]Almost heaven'));
  await band.create(song('Wonderwall', 'Oasis'));
  const books = [{ id: 'personal', name: 'Mein Liederbuch', dbName: 'a' }, { id: 'book-x', name: 'Band', dbName: 'b' }];
  const all = new SongRepository(await openAllBooksStore(books, async (db) => stores[db]));
  return { all, mine, band };
}

describe('Alle Liederbücher (Gesamtansicht)', () => {
  it('erst ab zwei Liederbüchern; wählen, merken, fällt zurück, wenn nur eins bleibt', () => {
    const st = memoryStorage();
    expect(hasAllBooks(st)).toBe(false);
    setActiveBook(ALL.id, st);
    expect(activeBook(st).id).toBe('personal');
    const band = addBook({ name: 'Band' }, st);
    expect(hasAllBooks(st)).toBe(true);
    setActiveBook(ALL.id, st);
    expect(activeBook(st).all).toBe(true);
    expect(activeBook(st).name).toBe('Alle Liederbücher');
    removeBook(band.id, st);
    expect(activeBook(st).id).toBe('personal');
  });

  it('IDs tragen das Buch und lassen sich wieder trennen', () => {
    expect(allBooksId('book-x', 'abc-1')).toBe('book-x~abc-1');
    expect(splitAllBooksId('book-x~abc-1')).toEqual({ bookId: 'book-x', songId: 'abc-1' });
    expect(splitAllBooksId('abc-1')).toBe(null);
  });

  it('zeigt die Lieder aller Bücher mit Buchnamen, ohne Gelöschte; gleiche Lieder aus zwei Büchern bleiben getrennt', async () => {
    const { all } = await twoBooks();
    const list = await all.list();
    expect(list.map((s) => `${s.title} (${s.bookName})`)).toEqual([
      'Country Roads (Band)', 'Kein schöner Land (Mein Liederbuch)', 'Wonderwall (Mein Liederbuch)', 'Wonderwall (Band)',
    ]);
    expect(new Set(list.map((s) => s.id)).size).toBe(4);
  });

  it('Suche über alle Bücher: Titel, Liedtext und Anfangsbuchstaben', async () => {
    const { all } = await twoBooks();
    expect((await all.list({ query: 'wonderwall' })).length).toBe(2);
    expect((await all.list({ query: 'heaven' })).map((s) => s.bookName)).toEqual(['Band']);
    expect((await all.list({ query: 'ksl' })).map((s) => s.title)).toEqual(['Kein schöner Land']);
  });

  it('Sortierung nach Liederbuch: Reihenfolge der Bücher, darin nach Titel', async () => {
    const { all } = await twoBooks();
    const sorted = sortSongs(await all.list(), 'book');
    expect(sorted.map((s) => `${s.bookName}: ${s.title}`)).toEqual([
      'Mein Liederbuch: Kein schöner Land', 'Mein Liederbuch: Wonderwall', 'Band: Country Roads', 'Band: Wonderwall',
    ]);
  });

  it('Transponieren in der Gesamtansicht landet im Buch des Liedes (ohne fremde Felder)', async () => {
    const { all, band } = await twoBooks();
    const roads = (await all.list({ query: 'country' }))[0];
    await all.update(roads.id, { transpose: 2 });
    band.invalidate();
    const rec = (await band.list({ query: 'country' }))[0];
    expect(rec.transpose).toBe(2);
    expect(rec.id).toBe(splitAllBooksId(roads.id).songId);
    expect('bookName' in rec || 'bookId' in rec).toBe(false);
  });

  it('Anlegen geht in der Gesamtansicht nicht', async () => {
    const { all } = await twoBooks();
    let err = null;
    try {
      await all.create(song('Neu'));
    } catch (e) {
      err = e;
    }
    expect(Boolean(err)).toBe(true);
  });
});
