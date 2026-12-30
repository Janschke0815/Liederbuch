import { describe, it, expect } from './runner.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { ConflictError, SyncEngine } from '../src/sync/sync-engine.js';
import { AccountProvider, accountBookKey } from '../src/sync/account-provider.js';
import { AccountClient, normalizeName, normalizeServer, normalizeWords, relayUrl } from '../src/sync/account.js';
import { newWords, ownerIdOf, validWords } from '../src/sync/evolu-db.js';
import { addBook, adoptAccountBook, bookKey, listBooks } from '../src/books.js';
import { connectedVia, syncKindOf } from '../src/sync/book-settings.js';

const WORDS = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const thrown = async (p) => p.then(() => null, (e) => e);

/** Kontoserver-Attrappe: merkt sich alles, was über die Leitung geht. */
function fakeServer() {
  const s = { account: null, sent: [] };
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  s.fetch = async (url, { body }) => {
    const action = url.split('/').at(-1);
    s.sent.push(body);
    const i = JSON.parse(body);
    const a = s.account;
    if (action === 'register') {
      s.account = i;
      return reply({});
    }
    if (!a || i.name !== a.name) return reply({ error: 'login' }, 401);
    if (action === 'salt') return reply({ salt: a.salt, iterations: a.iterations });
    if (action === 'reset' ? i.recovery !== a.recovery : i.auth !== a.auth) return reply({ error: action === 'reset' ? 'recovery' : 'login' }, 401);
    if (action === 'login') return reply({ wrapped: a.wrapped });
    if (action === 'remove') s.account = null;
    else Object.assign(a, { salt: i.salt, iterations: i.iterations, auth: i.newAuth, wrapped: i.wrapped });
    return reply({});
  };
  return s;
}
const client = (s) => new AccountClient('https://k.example', { fetch: s.fetch, iterations: 1000 });
const signUp = (s) => client(s).register({ name: 'anna', password: 'lagerfeuer-lied', words: WORDS, owner: 'o' });

describe('Konto: Anmeldung', () => {
  it('vereinheitlicht Name, Wörter und Serveradresse', () => {
    expect(normalizeName(' Jörg.W ')).toBe('jörg.w');
    expect(normalizeName('zwei Wörter')).toBe(null);
    expect(normalizeWords('1. Abandon,\n2. ABOUT ')).toBe('abandon about');
    expect(normalizeServer('konto.example.de/')).toBe('https://konto.example.de');
    expect(normalizeServer('https://nas.example:8443/konto/')).toBe('https://nas.example:8443/konto');
    expect(normalizeServer('http://konto.example.de')).toBe(null);
    expect(normalizeServer('http://localhost:4100')).toBe('http://localhost:4100');
    expect(normalizeServer('')).toBe(null);
    expect(relayUrl('https://konto.example.de')).toBe('wss://konto.example.de/relay');
    expect(relayUrl('')).toBe('wss://free.evoluhq.com/');
  });

  it('legt an, meldet an – und schickt weder Passwort noch Wörter an den Server', async () => {
    const s = fakeServer();
    await signUp(s);
    expect(await client(s).login('anna', 'lagerfeuer-lied')).toBe(WORDS);
    expect(s.sent.some((b) => b.includes('lagerfeuer') || b.includes('abandon'))).toBe(false);
    expect((await thrown(client(s).login('anna', 'falsch'))).code).toBe('login');
  });

  it('ändert das Passwort und setzt es mit den 12 Wörtern zurück', async () => {
    const s = fakeServer();
    await signUp(s);
    await client(s).changePassword('anna', 'lagerfeuer-lied', 'neues-passwort');
    expect((await thrown(client(s).login('anna', 'lagerfeuer-lied'))).code).toBe('login');
    expect(await client(s).login('anna', 'neues-passwort')).toBe(WORDS);
    expect((await thrown(client(s).reset('anna', WORDS.replace('about', 'zoo'), 'drittes-passwort'))).code).toBe('recovery');
    await client(s).reset('anna', WORDS, 'drittes-passwort');
    expect(await client(s).login('anna', 'drittes-passwort')).toBe(WORDS);
  });

  it('lehnt einen Server ab, der das Passwort schwächer schützen will', async () => {
    const s = fakeServer();
    await signUp(s);
    s.account.iterations = 1;
    expect((await thrown(client(s).login('anna', 'lagerfeuer-lied'))).code).toBe('server');
  });

  it('erzeugt gültige 12 Wörter mit fester Kennung', () => {
    const words = newWords();
    expect(words.split(' ').length).toBe(12);
    expect(validWords(words)).toBe(true);
    expect(validWords(WORDS.replace('about', 'zoo'))).toBe(false);
    expect(ownerIdOf(WORDS)).toBe(ownerIdOf(WORDS));
    expect(ownerIdOf(words) === ownerIdOf(WORDS)).toBe(false);
  });
});

/** Gemeinsame Datenbank mehrerer Geräte (statt Evolu). */
function memoryDb() {
  const rows = new Map();
  const db = {
    version: 1, puts: 0,
    ready: async () => {},
    rows: () => [...rows.values()],
    async put(list) {
      db.puts += list.length;
      for (const r of list) rows.set(`${r.book} ${r.kind} ${r.rec}`, r);
      db.version++;
    },
  };
  return db;
}

describe('Konto: Speicherort', () => {
  const device = (db, name, bookKeyName = 'personal') => {
    let n = 0;
    const repo = new SongRepository(createMemoryStore(), { newId: () => `${name}${++n}` });
    const engine = new SyncEngine(repo, new AccountProvider({ open: async () => db, bookKey: bookKeyName }));
    engine.state = 'idle';
    return { repo, engine };
  };
  const titles = async (d) => (await d.repo.list()).map((s) => s.title).sort();

  it('gleicht zwei Geräte ab und schreibt nur Geändertes', async () => {
    const db = memoryDb();
    const [a, b] = [device(db, 'a'), device(db, 'b')];
    await a.repo.create('{title: Eins}');
    await b.repo.create('{title: Zwei}');
    for (const d of [a, b, a]) await d.engine.sync();
    expect(await titles(a)).toEqual(['Eins', 'Zwei']);
    expect(await titles(b)).toEqual(['Eins', 'Zwei']);
    expect(db.puts).toBe(2);
    await a.repo.remove('a1');
    for (const d of [a, b]) await d.engine.sync();
    expect(await titles(b)).toEqual(['Zwei']);
    expect(db.puts).toBe(3);
  });

  it('trennt Liederbücher im selben Konto', async () => {
    const db = memoryDb();
    const [a, band] = [device(db, 'a'), device(db, 'b', 'Liederbuch – Band.json')];
    await a.repo.create('{title: Eins}');
    await a.engine.sync();
    await band.engine.sync();
    expect(await titles(band)).toEqual([]);
  });

  it('meldet einen Konflikt, wenn sich das Konto seit dem Lesen geändert hat', async () => {
    const db = memoryDb();
    const p = new AccountProvider({ open: async () => db, bookKey: 'personal' });
    expect(await p.read(null)).toBe(null);
    await db.put([{ book: 'personal', kind: 'songs', rec: 'x', data: '{"id":"x"}' }]);
    expect(await thrown(p.write({ songs: [] }, null)) instanceof ConflictError).toBe(true);
    const r = await p.read(null);
    expect(await p.read(r.version)).toEqual({ unchanged: true });
    await db.put([{ book: 'personal', kind: 'songs', rec: 'y', data: '{"id":"y"}' }]);
    expect(await thrown(p.write(r.data, r.version)) instanceof ConflictError).toBe(true);
  });

  it('nennt die Liederbücher des Kontos und trägt sie auf einem neuen Gerät ein', async () => {
    const m = new Map();
    const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    const db = memoryDb();
    const key = accountBookKey(addBook({ name: 'Band' }, { ...storage, getItem: () => null, setItem() {} }));
    await db.put([{ book: key, kind: 'book', rec: 'name', data: '{"id":"name","name":"Unsere Band"}' }]);
    const [entry] = await new AccountProvider({ open: async () => db, bookKey: 'personal' }).listBooks();
    expect(entry).toEqual({ key, name: 'Unsere Band' });
    const book = adoptAccountBook(entry, storage);
    expect(accountBookKey(listBooks(storage).find((b) => b.id === book.id))).toBe(key);
    expect([syncKindOf(book, storage), connectedVia(book, storage), storage.getItem(bookKey(book, 'sync.kind'))]).toEqual(['account', 'account', 'account']);
  });
});
