import { describe, it, expect } from './runner.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { ConflictError, SyncEngine, mergeRecords } from '../src/sync/sync-engine.js';
import { fingerprint, MAX_VERSIONS, SongVersions } from '../src/sync/song-versions.js';

/** Uhr in Sekunden ab 1.1.2026; jeder Zugriff rückt eine Sekunde weiter. */
let clock = 0;
const at = (s) => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString();
const now = () => at(clock++);

function memoryCloud() {
  let file = null;
  let version = 0;
  return {
    async read(known) {
      if (!file) return null;
      return known === version ? { unchanged: true } : { data: structuredClone(file), version };
    },
    async write(data, expected) {
      if ((file ? version : null) !== expected) throw new ConflictError();
      file = structuredClone(data);
      return ++version;
    },
    peek: () => file,
    /** ein Gerät schreibt ohne Prüfung über alles hinweg (gleichzeitiges Schreiben bei Google Drive) */
    force(data) {
      file = structuredClone(data);
      version++;
    },
  };
}

function device(name, cloud) {
  let n = 0;
  const repo = new SongRepository(createMemoryStore(), { now, newId: () => `${name}${++n}` });
  const versions = new SongVersions(async () => createMemoryStore(), { now });
  const engine = new SyncEngine(repo, cloud, { versions });
  engine.state = 'idle';
  const conflicts = [];
  engine.addEventListener('conflict', (e) => conflicts.push(...e.detail));
  return { repo, versions, engine, conflicts, sync: () => engine.sync(), text: async (id) => (await repo.get(id))?.chordpro };
}

/** Zwei Geräte mit demselben, schon abgeglichenen Lied. */
async function pair() {
  const cloud = memoryCloud();
  const A = device('a', cloud);
  const B = device('b', cloud);
  const { id } = await A.repo.create('{title: Lied}\nalt');
  await A.sync();
  await B.sync();
  await A.sync();
  return { cloud, A, B, id };
}

const rec = (chordpro, updatedAt, extra = {}) => ({
  id: 'a', chordpro, transpose: 0, accidentals: 'auto', note: '', createdAt: at(0), updatedAt, deletedAt: null, ...extra,
});
const baseOf = (r, mine = false) => new Map([[r.id, { hash: fingerprint(r), updatedAt: r.updatedAt, mine }]]);

describe('Gemeinsamer Stand: wer hat seit dem letzten Abgleich etwas geändert?', () => {
  it('nur die anderen: ihre Fassung gewinnt, auch wenn die hiesige grundlos einen späteren Zeitstempel trägt', () => {
    const base = rec('alt', at(1));
    const r = mergeRecords([rec('alt', at(99))], [rec('neu', at(5))], undefined, baseOf(base));
    expect(r.merged[0].chordpro).toBe('neu');
    expect(r.toLocal[0].chordpro).toBe('neu');
    expect(r.merged[0].updatedAt > at(99)).toBe(true); // gilt so auch auf allen anderen Geräten
    expect(r.lost[0].conflict).toBe(false);
  });

  it('nur hier: die eigene Änderung gewinnt gegen einen grundlos späteren Zeitstempel', () => {
    const r = mergeRecords([rec('neu', at(5))], [rec('alt', at(99))], undefined, baseOf(rec('alt', at(1))));
    expect(r.merged[0].chordpro).toBe('neu');
    expect(r.remoteChanged).toBe(true);
    expect(r.lost.length).toBe(0);
  });

  it('umgestellte Harp-Schreibweise ist keine Änderung', () => {
    expect(fingerprint(rec('[-4]la', at(1)))).toBe(fingerprint(rec('[*-4]la', at(2))));
    const r = mergeRecords([rec('[*-4]alt', at(99))], [rec('[*-4]neu', at(5))], undefined, baseOf(rec('[-4]alt', at(1))));
    expect(r.merged[0].chordpro).toBe('[*-4]neu');
  });

  it('ohne gemeinsamen Stand entscheidet der Zeitpunkt; die andere Fassung wird aufgehoben', () => {
    const r = mergeRecords([rec('hier', at(5))], [rec('dort', at(9))], undefined, new Map());
    expect(r.merged[0].chordpro).toBe('dort');
    expect(r.lost.map((x) => [x.record.chordpro, x.conflict])).toEqual([['hier', false]]);
  });

  it('versehentlich überschriebene Änderung lädt das Gerät wieder hoch', async () => {
    const { cloud, A, id } = await pair();
    const old = structuredClone(cloud.peek());
    await A.repo.update(id, { chordpro: '{title: Lied}\nneu' });
    await A.sync();
    cloud.force(old); // anderes Gerät schreibt gleichzeitig seinen alten Stand
    await A.sync();
    expect(await A.text(id)).toBe('{title: Lied}\nneu');
    expect(cloud.peek().songs[0].chordpro).toBe('{title: Lied}\nneu');
  });
});

describe('Frühere Fassungen', () => {
  it('gleichzeitig geändert: die neuere gilt überall, die andere ist aufgehoben und wird gemeldet', async () => {
    const { A, B, id } = await pair();
    await A.repo.update(id, { chordpro: '{title: Lied}\nvon A' });
    await B.repo.update(id, { chordpro: '{title: Lied}\nvon B' }); // später
    await A.sync();
    await B.sync();
    await A.sync();
    expect([await A.text(id), await B.text(id)]).toEqual(['{title: Lied}\nvon B', '{title: Lied}\nvon B']);
    expect(B.conflicts).toEqual([id]);
    expect((await B.versions.list(id)).map((v) => [v.chordpro, v.conflict])).toEqual([['{title: Lied}\nvon A', true]]);
    // auch auf A, dessen eigene Änderung ersetzt wurde
    expect((await A.versions.list(id))[0].chordpro).toBe('{title: Lied}\nvon A');
  });

  it('gewöhnliche Änderung eines anderen Geräts: kein Konflikt, vorige Fassung aufgehoben', async () => {
    const { A, B, id } = await pair();
    await B.repo.update(id, { chordpro: '{title: Lied}\nneu' });
    await B.sync();
    await A.sync();
    expect(await A.text(id)).toBe('{title: Lied}\nneu');
    expect([A.conflicts, B.conflicts]).toEqual([[], []]);
    expect((await A.versions.list(id)).map((v) => v.chordpro)).toEqual(['{title: Lied}\nalt']);
  });

  it('tippt jemand anderes, bleibt der Stand vor dem Tippen statt jeder Zwischenfassung', async () => {
    const { A, B, id } = await pair();
    for (const text of ['n', 'ne', 'neu']) {
      await B.repo.update(id, { chordpro: text });
      await B.sync();
      await A.sync();
    }
    expect(await A.text(id)).toBe('neu');
    expect((await A.versions.list(id)).map((v) => v.chordpro)).toEqual(['{title: Lied}\nalt']);
  });

  it('hier geändert, woanders gelöscht: die Änderung geht nicht verloren', async () => {
    const { A, B, id } = await pair();
    await A.repo.update(id, { chordpro: '{title: Lied}\nvon A' });
    await B.repo.remove(id); // später
    await B.sync();
    await A.sync();
    expect(await A.repo.get(id)).toBe(undefined);
    expect(A.conflicts).toEqual([id]);
    expect((await A.versions.list(id))[0].chordpro).toBe('{title: Lied}\nvon A');
  });

  it('höchstens MAX_VERSIONS, nichts doppelt, endgültig Gelöschtes wird vergessen', async () => {
    const v = new SongVersions(async () => createMemoryStore(), { now });
    for (let i = 0; i < MAX_VERSIONS + 5; i++) await v.add([{ record: rec(`Text ${i}`, at(i)), keep: true }]);
    await v.add([{ record: rec(`Text ${MAX_VERSIONS + 4}`, at(1)), keep: true }]);
    const list = await v.list('a');
    expect([list.length, list[0].chordpro]).toEqual([MAX_VERSIONS, `Text ${MAX_VERSIONS + 4}`]);
    await v.setBases([rec('', at(99), { deletedAt: at(99) })], new Set());
    expect(await v.list('a')).toEqual([]);
  });

  it('lässt sich der Versionsspeicher nicht öffnen, läuft der Abgleich trotzdem', async () => {
    const cloud = memoryCloud();
    const repo = new SongRepository(createMemoryStore(), { now, newId: () => 'x' });
    const e = new SyncEngine(repo, cloud, { versions: new SongVersions(async () => { throw new Error('gesperrt'); }) });
    e.state = 'idle';
    await repo.create('{title: X}');
    await e.sync();
    expect([e.state, cloud.peek().songs.length]).toEqual(['idle', 1]);
  });
});
