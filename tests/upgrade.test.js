import { describe, it, expect } from './runner.js';
import { upgradeHarpSyntax } from '../src/core/harp-transpose.js';
import { upgradeSongText, upgradeSongs } from '../src/storage/upgrade.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { mergeRecords } from '../src/sync/sync-engine.js';

describe('Alte Harp-Schreibweise umstellen', () => {
  it('Tabs ohne Stern werden Anmerkungen, {harp:} wird {meta: harp}', () => {
    const old = '{title: X}\n{harp: C}\n[C][-4]Oh [*Riff]my [7 8]dar[*-5]ling [Am]\n[4] [-3\'] | [6o]';
    expect(upgradeHarpSyntax(old)).toBe('{title: X}\n{meta: harp C}\n[C][*-4]Oh [*Riff]my [*7 8]dar[*-5]ling [Am]\n[*4] [*-3\'] | [*6o]');
  });

  it('Tab-, Raster- und Notenabschnitte, andere Direktiven und #-Zeilen bleiben', () => {
    const t = '{sot}\n[4]\n{eot}\n{start_of_abc}\n[4]\n{end_of_abc}\n# [4]\n{comment: Intro [4]}\n{harp:}';
    expect(upgradeHarpSyntax(t)).toBe(t);
  });

  it('nichts umzustellen: derselbe Text', () => {
    const t = '{title: X}\n{meta: harp C}\n[G]Oh [*-4]my [*?]x';
    expect(upgradeSongText(t)).toBe(t);
    expect(upgradeSongText('[G]la [Am]la')).toBe('[G]la [Am]la');
  });

  it('beim Start: nur geänderte Lieder werden geschrieben, gelöschte bleiben', async () => {
    let n = 0;
    const repo = new SongRepository(createMemoryStore(), { now: () => '2026-12-18T10:00:00.000Z', newId: () => `s${++n}` });
    const a = await repo.create('{title: A}\n[-4]la');
    const b = await repo.create('{title: B}\n[*-4]la');
    const c = await repo.create('{title: C}\n[4]la');
    await repo.remove(c.id);
    expect(await upgradeSongs(repo)).toBe(1);
    expect((await repo.get(a.id)).chordpro).toBe('{title: A}\n[*-4]la');
    expect((await repo.get(b.id)).updatedAt).toBe(b.updatedAt);
    expect((await repo.allRecords()).find((r) => r.id === c.id).chordpro).toBe('{title: C}\n[4]la');
    expect(await upgradeSongs(repo)).toBe(0);
  });
});

describe('Umstellen und Abgleich: ein lange nicht benutztes Gerät überschreibt nichts', () => {
  const at = (day) => `2026-12-${day}T10:00:00.000Z`;
  /** Gerät mit Uhr; die Lieder kommen wie beim Abgleich mit ihrem eigenen Zeitstempel hinein. */
  async function device(now, songs) {
    const repo = new SongRepository(createMemoryStore(), { now: () => now });
    await repo.applyRemote(songs.map((s) => ({ transpose: 0, accidentals: 'auto', note: '', createdAt: at('01'), deletedAt: null, ...s })));
    return repo;
  }
  const old = { id: 'a', chordpro: '{title: A}\n[-4]alt', updatedAt: at('01') };

  it('spätere Änderung der anderen gewinnt gegen das umgestellte alte Lied', async () => {
    const laptop = await device(at('25'), [old]);
    const cloud = await device(at('20'), [{ ...old, chordpro: '{title: A}\n[*-4]neu', updatedAt: at('20') }]);
    expect(await upgradeSongs(laptop)).toBe(1);
    const r = mergeRecords(await laptop.allRecords(), await cloud.allRecords());
    expect(r.merged[0].chordpro).toBe('{title: A}\n[*-4]neu');
    expect(r.remoteChanged).toBe(false);
  });

  it('inzwischen gelöschte Lieder kommen nicht zurück', async () => {
    const laptop = await device(at('25'), [old]);
    await upgradeSongs(laptop);
    const r = mergeRecords(await laptop.allRecords(), [{ ...old, updatedAt: at('20'), deletedAt: at('20') }]);
    expect(r.merged[0].deletedAt).toBe(at('20'));
  });

  it('ohne fremde Änderung setzt sich die neue Schreibweise durch, auf allen Geräten gleich', async () => {
    const one = await device(at('24'), [old]);
    const two = await device(at('25'), [old]);
    await upgradeSongs(one);
    await upgradeSongs(two);
    const r = mergeRecords(await one.allRecords(), [{ transpose: 0, accidentals: 'auto', note: '', createdAt: at('01'), deletedAt: null, ...old }]);
    expect(r.merged[0].chordpro).toBe('{title: A}\n[*-4]alt');
    expect(mergeRecords(await one.allRecords(), await two.allRecords()).remoteChanged).toBe(false);
  });
});
