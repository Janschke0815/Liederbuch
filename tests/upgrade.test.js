import { describe, it, expect } from './runner.js';
import { upgradeHarpSyntax } from '../src/core/harp-transpose.js';
import { upgradeSongText, upgradeSongs } from '../src/storage/upgrade.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';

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
