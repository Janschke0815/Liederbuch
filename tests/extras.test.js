// Bekannte Griffe, Ukulele/Linkshänder, Liednummern, Link, Kürzel-Suche, Ablauf, Setlisten (Datum,
// Anheften, Mischen), Erinnerung an die Sicherung.
import { describe, it, expect } from './runner.js';
import { CHORD_TONES, ukuleleShape, chordType } from '../src/core/chord-shapes.js';
import { parseChord, noteIndex } from '../src/core/chords.js';
import { chordDiagram } from '../src/render/chord-diagram.js';
import { parseChordPro } from '../src/core/chordpro.js';
import { renderSong, safeLink } from '../src/render/song-view.js';
import { parseKnown } from '../src/core/playable.js';
import { getMeta, setMeta } from '../src/core/meta-edit.js';
import { SongRepository, deriveSummary, initials } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { sortSongs, sortDirectionLabel } from '../src/core/song-list.js';
import { arrangeSong, findBlock } from '../src/core/song-order.js';
import { slimSetlist, sortSetlists, shuffled } from '../src/storage/setlists.js';
import { setlistToFile, fileToSetlist } from '../src/formats/chordpro-files.js';
import { backupDue } from '../src/core/backup-reminder.js';

const UKE = [7, 0, 4, 9];
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SUFFIX = { maj: '', m: 'm' };

describe('Griffbilder: Ukulele und Linkshänder', () => {
  it('jeder Ukulele-Griff hat alle Töne des Akkords (bei 5 Tönen ohne Quinte), keine fremden', () => {
    const wrong = [];
    for (const root of ROOTS) {
      for (const [type, tones] of Object.entries(CHORD_TONES)) {
        const name = root + (SUFFIX[type] ?? type);
        const shape = ukuleleShape(name);
        if (!shape) {
          wrong.push(`${name}: kein Griff`);
          continue;
        }
        const r = noteIndex(root);
        let want = tones.map((t) => (r + t) % 12);
        if (want.length > 4) want = want.filter((t) => t !== (r + 7) % 12);
        const got = new Set(shape.frets.map((f, i) => (UKE[i] + f) % 12));
        if (!want.every((t) => got.has(t)) || [...got].some((t) => !want.includes(t))) wrong.push(`${name}: ${shape.frets}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('die üblichen Ukulele-Griffe', () => {
    for (const [name, frets] of [['C', [0, 0, 0, 3]], ['G', [0, 2, 3, 2]], ['F', [2, 0, 1, 0]], ['Am', [2, 0, 0, 0]], ['A7', [0, 1, 0, 0]], ['Em', [0, 4, 0, 2]]]) {
      expect([name, ukuleleShape(name).frets]).toEqual([name, frets]);
    }
    expect(chordType('xyz')).toBe(null);
    expect(ukuleleShape('Xyz')).toBe(null);
    expect(parseChord('Am').root).toBe('A');
  });

  it('Griffbild: 4 Saiten für Ukulele, gespiegelt für Linkshänder', () => {
    const uke = chordDiagram('C', { instrument: 'ukulele' });
    const lines = (d) => [...d.querySelectorAll('line')].filter((l) => l.getAttribute('x1') === l.getAttribute('x2')).length;
    expect(lines(uke)).toBe(4);
    expect(lines(chordDiagram('C'))).toBe(6);
    // C-Dur Gitarre: tiefe E-Saite gedämpft (×) – links, für Linkshänder rechts
    const x = (d) => Number([...d.querySelectorAll('text')].find((t) => t.textContent === '×').getAttribute('x'));
    expect(x(chordDiagram('C', { leftHanded: true })) > x(chordDiagram('C'))).toBe(true);
    expect(uke.dataset.chord).toBe('C');
  });

  it('bekannte Griffe bekommen kein Griffbild (auch enharmonisch, in der gespielten Tonart)', () => {
    const song = parseChordPro('[G]la [C]li [D]lu [A#]lo');
    const names = (opts) => [...renderSong(song, opts).querySelectorAll('.chord-diagram figcaption')].map((f) => f.textContent);
    expect(names({ diagrams: { hide: parseKnown('G, c Bb') } })).toEqual(['D']);
    expect(names({ transpose: 2, diagrams: { hide: parseKnown('A D') } })).toEqual(['E', 'C']);
    expect(names({})).toEqual(['G', 'C', 'D', 'A#']);
  });
});

describe('Liednummer und Link', () => {
  it('{meta: number …} lesen und setzen, steht im Kopf nach dem Titel', () => {
    const t = setMeta('{title: A}\n{artist: B}\n\nla', 'number', '34');
    expect(t).toBe('{title: A}\n{meta: number 34}\n{artist: B}\n\nla');
    expect(getMeta(t, 'number')).toBe('34');
    expect(setMeta(t, 'number', '')).toBe('{title: A}\n{artist: B}\n\nla');
    expect(deriveSummary(t).number).toBe('34');
    expect(parseChordPro(t).meta.number).toBe('34');
    const l = setMeta('{title: A}\n\nla', 'link', 'https://youtu.be/x');
    expect(getMeta(l, 'link')).toBe('https://youtu.be/x');
    expect(getMeta(l, 'number')).toBe('');
  });

  it('Nummer vor dem Titel, Link als „Anhören“ – nur http(s)', () => {
    const h = renderSong(parseChordPro('{title: Mond}\n{meta: number 7}\n{meta: link youtu.be/abc}\nla'));
    expect(h.querySelector('.song-number').textContent).toBe('7');
    expect(h.querySelector('.song-link').getAttribute('href')).toBe('https://youtu.be/abc');
    expect(safeLink('javascript:alert(1)')).toBe('');
    expect(safeLink('')).toBe('');
  });

  it('sortieren nach Nummer: 2 vor 10, ohne Nummer ans Ende', () => {
    const songs = [{ title: 'C', number: '10' }, { title: 'A', number: '' }, { title: 'B', number: '2' }, { title: 'D', number: '2a' }];
    expect(sortSongs(songs, 'number').map((s) => s.title)).toEqual(['B', 'D', 'C', 'A']);
    expect(sortSongs(songs, 'number', {}, true).map((s) => s.title)).toEqual(['C', 'D', 'B', 'A']);
    expect(sortDirectionLabel('number')).toBe('1–9');
  });
});

describe('Suche: Nummer und Anfangsbuchstaben', () => {
  it('„34“ findet Lied Nr. 34 zuerst, „ctf“ findet „Come Thou Fount“, auch über die erste Zeile', async () => {
    let n = 0;
    const repo = new SongRepository(createMemoryStore(), { now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(), newId: () => `s${++n}` });
    await repo.create('{title: Come Thou Fount}\nla');
    await repo.create('{title: Lied}\n{meta: number 34}\n[G]Country roads take me home');
    await repo.create('{title: Zahl 34 im Titel}\nla');
    expect((await repo.list({ query: 'ctf' })).map((s) => s.title)).toEqual(['Come Thou Fount']);
    expect((await repo.list({ query: 'crt' })).map((s) => s.title)).toEqual(['Lied']);
    expect((await repo.list({ query: '34' })).map((s) => s.title)).toEqual(['Lied', 'Zahl 34 im Titel']);
    expect(initials('come thou fount of every')).toBe('ctfoe');
  });
});

describe('Ablauf der Abschnitte', () => {
  const song = parseChordPro(`{title: T}
{start_of_verse: Strophe 1}
eins
{end_of_verse}
{start_of_chorus}
refrain
{end_of_chorus}
{start_of_verse: Strophe 2}
zwei
{end_of_verse}
{start_of_bridge}
brücke
{end_of_bridge}
{start_of_part: Solo}
solo
{end_of_part}`);

  it('Kürzel und Namen, Wiederholungen markiert, Unbekanntes gemeldet', () => {
    const r = arrangeSong(song, 'S1 R S2, R B Solo R X9');
    expect(r.blocks.map((b) => b.block.lines.find((l) => l.type === 'lyrics')?.segments[0].text)).toEqual(['eins', 'refrain', 'zwei', 'refrain', 'brücke', 'solo', 'refrain']);
    expect(r.blocks.map((b) => b.again)).toEqual([false, false, false, true, false, false, true]);
    expect(r.missing).toEqual(['X9']);
    expect(findBlock(song.blocks, 'strophe2').label).toBe('Strophe 2');
    expect(findBlock(song.blocks, 'R3').kind).toBe('chorus');
    expect(arrangeSong(song, '')).toBe(null);
    expect(arrangeSong(song, 'Q')).toBe(null);
  });

  it('Vorschau zeigt den Ablauf, der Druck nennt ihn im Kopf', () => {
    const src = '{title: T}\n{meta: order R S1 R}\n{sov}\neins\n{eov}\n{soc}\nref\n{eoc}';
    const view = renderSong(parseChordPro(src), { arrange: true });
    expect([...view.querySelectorAll('.block')].map((b) => b.className)).toEqual(['block block--chorus', 'block block--verse', 'block block--chorus block--again']);
    const print = renderSong(parseChordPro(src));
    expect(print.querySelector('.song-info').textContent).toBe('Ablauf: R S1 R');
    expect(print.querySelectorAll('.block').length).toBe(2);
  });
});

describe('Setlisten: Datum, Anheften, Mischen', () => {
  it('Datum und Anheften werden gespeichert und sortieren die Übersicht', () => {
    expect(slimSetlist({ id: 'a', name: 'X', date: '2026-12-05', pinned: true }).date).toBe('2026-12-05');
    expect(slimSetlist({ id: 'a', name: 'X', date: 'morgen', pinned: 'ja' })).toEqual({
      id: 'a', name: 'X', date: '', pinned: false, items: [], createdAt: null, updatedAt: null, deletedAt: null,
    });
    const list = [{ name: 'B' }, { name: 'Alt', date: '2026-01-01' }, { name: 'Neu', date: '2026-12-01' }, { name: 'Z', pinned: true }, { name: 'A' }];
    expect(sortSetlists(list).map((s) => s.name)).toEqual(['Z', 'Neu', 'Alt', 'A', 'B']);
  });

  it('Setlisten-Datei behält Datum und Anheften', () => {
    const text = setlistToFile({ name: 'Gig', date: '2026-12-05', pinned: true, items: [{ songId: 'a', transpose: null, note: '' }] }, () => 'Lied.cho');
    const back = fileToSetlist(text, 'Gig.txt', () => 'a');
    expect([back.date, back.pinned, back.items.length]).toEqual(['2026-12-05', true, 1]);
    expect(fileToSetlist('Lied.cho\n', 'X.txt', () => 'a').date).toBe('');
  });

  it('Mischen: gleiche Einträge, andere Reihenfolge', () => {
    let k = 0;
    const seq = [0.1, 0.9, 0.5, 0.3];
    const out = shuffled([1, 2, 3, 4, 5], () => seq[k++ % seq.length]);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(out.join() === '1,2,3,4,5').toBe(false);
  });
});

describe('Erinnerung an die Sicherung', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  const day = 864e5;
  const songs = (n, created = now - 40 * day, updated = created) =>
    Array.from({ length: n }, () => ({ createdAt: new Date(created).toISOString(), updatedAt: new Date(updated).toISOString() }));

  it('nur ohne Abgleich, ab 3 Liedern, nach 30 Tagen bzw. nie gesichert', () => {
    expect(backupDue({ songs: songs(3), synced: false, now })).toBe(true);
    expect(backupDue({ songs: songs(3), synced: true, now })).toBe(false);
    expect(backupDue({ songs: songs(2), synced: false, now })).toBe(false);
    expect(backupDue({ songs: songs(3), synced: false, readOnly: true, now })).toBe(false);
    expect(backupDue({ songs: songs(3, now - 2 * day), synced: false, now })).toBe(false); // ganz neu
    const old = new Date(now - 31 * day).toISOString();
    expect(backupDue({ songs: songs(3, now - 60 * day, now - day), synced: false, lastBackup: old, now })).toBe(true);
    expect(backupDue({ songs: songs(3, now - 60 * day), synced: false, lastBackup: old, now })).toBe(false); // nichts geändert
    expect(backupDue({ songs: songs(3), synced: false, lastReminder: new Date(now - 3 * day).toISOString(), now })).toBe(false);
  });
});
