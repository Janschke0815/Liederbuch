// Urheberrecht unter dem Lied, Druck schwarz-weiß, Tonart-Suche, Setlisten-Einträge ohne Lied, Statistik.
import { describe, it, expect } from './runner.js';
import { parseChordPro } from '../src/core/chordpro.js';
import { renderSong } from '../src/render/song-view.js';
import { getMeta, setMeta } from '../src/core/meta-edit.js';
import { writtenKey, playedKey, sameKey, splitKeyQuery } from '../src/core/song-key.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { slimSetlist, isTextItem } from '../src/storage/setlists.js';
import { setlistToFile, fileToSetlist } from '../src/formats/chordpro-files.js';
import { sortSongs, sortDirectionLabel, playCount, countsAsPlay, PLAY_GAP } from '../src/core/song-list.js';
import { QUICK_OPTIONS } from '../src/print/print-quick.js';
import { DEFAULT_PRINT_OPTIONS } from '../src/print/songbook.js';

describe('Urheberrecht', () => {
  it('steht klein unter dem Lied, „©“ wird ergänzt', () => {
    const a = renderSong(parseChordPro('{title: X}\n{copyright: 1965 Musikverlag}\nla'));
    expect(a.querySelector('.song-copyright').textContent).toBe('© 1965 Musikverlag');
    expect(a.lastElementChild.className).toBe('song-copyright');
    const b = renderSong(parseChordPro('{title: X}\n{copyright: (c) Verlag}\nla'));
    expect(b.querySelector('.song-copyright').textContent).toBe('(c) Verlag');
    expect(renderSong(parseChordPro('{title: X}\nla')).querySelector('.song-copyright')).toBe(null);
  });
  it('Liedinfo liest und setzt {copyright:}', () => {
    const t = setMeta('{title: X}\n{meta: link https://a.de}\nla', 'copyright', '© 2001 Y');
    expect(t).toBe('{title: X}\n{meta: link https://a.de}\n{copyright: © 2001 Y}\nla');
    expect(getMeta(t, 'copyright')).toBe('© 2001 Y');
  });
});

describe('Druck schwarz-weiß', () => {
  it('ist eine Druck-Option (aus) und lässt sich anheften', () => {
    expect(DEFAULT_PRINT_OPTIONS.gray).toBe(false);
    expect(QUICK_OPTIONS.find((o) => o.key === 'gray')?.kind).toBe('toggle');
  });
});

describe('Suche nach Tonart', () => {
  it('Tonart aus {key:} oder dem ersten Akkord', () => {
    expect(writtenKey(parseChordPro('{key: D}\n[G]la'))).toBe('D');
    expect(writtenKey(parseChordPro('{title: X}\n[Am7]la [G]li'))).toBe('Am');
    expect(writtenKey(parseChordPro('[Cmaj7]la'))).toBe('C');
    expect(writtenKey(parseChordPro('nur Text'))).toBe('');
  });
  it('Transposition und enharmonisch gleiche Tonarten', () => {
    expect(playedKey('G', 2)).toBe('A');
    expect(playedKey('Am', -2)).toBe('Gm');
    expect(sameKey('F#', 'Gb')).toBe(true);
    expect(sameKey('A', 'Am')).toBe(false);
  });
  it('„Tonart G“, „tonart: Am …“, „key:D“ und deutsche Namen', () => {
    expect(splitKeyQuery('Tonart G')).toEqual({ key: 'G', rest: '' });
    expect(splitKeyQuery('tonart: Am beatles')).toEqual({ key: 'Am', rest: 'beatles' });
    expect(splitKeyQuery('key:D')).toEqual({ key: 'D', rest: '' });
    expect(splitKeyQuery('Tonart Fis').key).toBe('F#');
    expect(splitKeyQuery('Tonart Es').key).toBe('Eb');
    expect(splitKeyQuery('Tonarten').key).toBe('');
  });
  it('die Liste filtert nach der gespielten Tonart', async () => {
    let n = 0;
    const repo = new SongRepository(createMemoryStore(), { now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(), newId: () => `s${++n}` });
    await repo.create('{title: Eins}\n{key: G}\nla');
    const zwei = await repo.create('{title: Zwei}\n[F]la');
    await repo.create('{title: Drei}\n[Em]la');
    await repo.update(zwei.id, { transpose: 2 });
    expect((await repo.list({ query: 'Tonart G' })).map((s) => s.title)).toEqual(['Eins', 'Zwei']);
    expect((await repo.list({ query: 'Tonart G zwei' })).map((s) => s.title)).toEqual(['Zwei']);
    expect((await repo.list({ query: 'Tonart Em' })).map((s) => s.title)).toEqual(['Drei']);
    expect((await repo.keys()).map((k) => `${k.key}:${k.count}`)).toEqual(['Em:1', 'G:2']);
  });
});

describe('Setlisten: Einträge ohne Lied', () => {
  it('bleiben beim Speichern erhalten, leere fallen weg', () => {
    const s = slimSetlist({ id: 'x', name: 'A', items: [{ songId: 'a' }, { text: '  Pause  ' }, { text: ' ' }, { songId: 'b', note: 'n' }] });
    expect(s.items).toEqual([
      { songId: 'a', transpose: null, note: '' },
      { songId: '', text: 'Pause' },
      { songId: 'b', transpose: null, note: 'n' },
    ]);
    expect(s.items.map(isTextItem)).toEqual([false, true, false]);
  });
  it('stehen in der Setlisten-Datei als [Pause]', () => {
    const file = setlistToFile({ name: 'A', items: [{ songId: 'a' }, { songId: '', text: 'Pause' }, { songId: 'b', note: 'Capo 2' }] }, (id) => `${id}.cho`);
    expect(file).toContain('a.cho\r\n[Pause]\r\nb.cho\r\n  Notiz: Capo 2');
    const back = fileToSetlist(file, 'A.txt', (f) => f.replace('.cho', ''));
    expect(back.items).toEqual([
      { songId: 'a', transpose: null, note: '' },
      { songId: '', text: 'Pause' },
      { songId: 'b', transpose: null, note: 'Capo 2' },
    ]);
  });
});

describe('Statistik: wie oft gespielt', () => {
  const songs = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }];
  it('sortiert nach Anzahl, früher gespielte zählen einmal, nie gespielte ans Ende', () => {
    const counts = { b: 5, c: 2 };
    const played = { a: '2026-01-01T00:00:00Z' };
    expect(playCount('a', counts, played)).toBe(1);
    expect(sortSongs(songs, 'often', played, false, counts).map((s) => s.id)).toEqual(['b', 'c', 'a']);
    expect(sortSongs([...songs, { id: 'd', title: 'D' }], 'often', played, true, counts).map((s) => s.id)).toEqual(['a', 'c', 'b', 'd']);
    expect(sortDirectionLabel('often')).toBe('oft zuerst');
  });
  it('Hin- und Herblättern zählt nicht mehrfach (erst nach einer Stunde wieder)', () => {
    const now = Date.parse('2026-01-01T12:00:00Z');
    expect(countsAsPlay('', now)).toBe(true);
    expect(countsAsPlay(new Date(now - 5 * 60 * 1000).toISOString(), now)).toBe(false);
    expect(countsAsPlay(new Date(now - PLAY_GAP).toISOString(), now)).toBe(true);
  });
});
