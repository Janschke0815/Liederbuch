// Akkord- und Harp-Fassung eines Liedes zusammenführen
import { describe, it, expect } from './runner.js';
import { splitMarks, joinMarks, syllableStarts, transferMarks, snapMarks, lineSimilarity, countMarks, mergeVersions } from '../src/formats/merge-versions.js';

const syl = (t) => syllableStarts(t).map((s, i, a) => t.slice(s, a[i + 1] ?? t.length).trim()).join('|');
const lineWith = (cp, start) => cp.split('\n').find((l) => l.replace(/\[[^\]]*\]/g, '').startsWith(start));

const CHORDS = `{title: Clementine}
{artist: Traditional}
{capo: 2}

{start_of_verse: Strophe 1}
[C]In a cavern, in a [G]canyon
[C]Dwelt a miner [G]forty-[C]niner
{end_of_verse}

{start_of_chorus: Refrain}
[C]Oh my darling, oh my [G]darling
{end_of_chorus}

{start_of_verse: Strophe 2}
[C]Light she was and like a [G]fairy
[C]Herring boxes [G]without [C]topses
{end_of_verse}
`;

const HARP = `{title: Clementine}
{harp: C}

{start_of_part: Intro}
[4] [4] [4] [3]
{end_of_part}

[4]In [4]a [4]ca[3]vern, [5]in [5]a [5]can[4]yon
[4]Dwelt [5]a [6]mi[6]ner [-5]for[5]ty-[-4]ni[-4]ner

[-4]Oh [5]my [6]dar[6]ling, [-5]oh [5]my [-4]dar[-4]ling
`;

describe('Fassungen zusammenführen: Bausteine', () => {
  it('Zeile in Text und Klammern zerlegen und wieder zusammensetzen', () => {
    const { lyric, marks } = splitMarks('[C]Oh my [G]dar[-4]ling');
    expect(lyric).toBe('Oh my darling');
    expect(marks).toEqual([{ pos: 0, text: 'C' }, { pos: 6, text: 'G' }, { pos: 9, text: '-4' }]);
    expect(joinMarks(lyric, marks)).toBe('[C]Oh my [G]dar[-4]ling');
  });
  it('an derselben Stelle: Akkord vor Harp-Tab', () => {
    expect(joinMarks('Oh', [{ pos: 0, text: '4' }, { pos: 0, text: 'C' }])).toBe('[C][4]Oh');
  });
  it('Silben grob nach Vokalen (stummes e zählt nicht)', () => {
    expect(syl('Clementine')).toBe('Cle|men|tine');
    expect(syl('Oh my darling')).toBe('Oh|my|dar|ling');
    expect(syl('Kein schöner Land')).toBe('Kein|schö|ner|Land');
    expect(syl('without machen')).toBe('with|out|ma|chen');
  });
  it('Klammern auf eine andere Strophe übertragen: gleiche Silbe', () => {
    const { lyric, marks } = splitMarks('[4]In [4]a [4]ca[3]vern');
    const to = 'Light she was and';
    expect(joinMarks(to, transferMarks(lyric, marks, to))).toBe('[4]Light [4]she [4]was [3]and');
  });
  it('mehr Silben in der Vorlage: der Rest kommt ans Zeilenende', () => {
    const { lyric, marks } = splitMarks('[4]a [5]b [6]c');
    expect(joinMarks('x y', transferMarks(lyric, marks, 'x y'))).toBe('[4]x [5]y[6]');
  });
  it('Akkorde rasten auf den Silbenanfang ein: im Wort auf ihre Silbe, über dem Leerzeichen aufs nächste Wort', () => {
    const snap = (line) => { const { lyric, marks } = splitMarks(line); return joinMarks(lyric, snapMarks(lyric, marks)); };
    expect(snap('In a c[C]avern')).toBe('In a [C]cavern');
    expect(snap('Dwelt a[G] miner')).toBe('Dwelt a [G]miner');
    expect(snap('his daughte[C]r')).toBe('his daugh[C]ter');
    expect(snap('Clementine[G]')).toBe('Clementine[G]');
  });
  it('Harp-Tabs: je eine eigene Silbe, Reihenfolge bleibt', () => {
    const snap = (line) => { const { lyric, marks } = splitMarks(line); return joinMarks(lyric, snapMarks(lyric, marks)); };
    expect(snap('[4]exc[4]ava[5]ting [6]for')).toBe('[4]ex[4]cava[5]ting [6]for');
    expect(snap('[4]ex[4]c[5]a[6]vating')).toBe('[4]ex[4]ca[5]va[6]ting'); // zusammengedrängt: verteilt
    expect(snap('his [5]daug[-4]hter')).toBe('his [5]daugh[-4]ter');
    expect(snap('a [-5]min[5]e[-4]')).toBe('a [-5][5]mine[-4]'); // mehr Töne als Silben
  });
  it('Ähnlichkeit zweier Zeilen', () => {
    expect(lineSimilarity('Oh my darling!', 'oh my Darling')).toBe(1);
    expect(lineSimilarity('Oh my darling', 'Light she was')).toBe(0);
  });
  it('Akkorde und Harp-Tabs zählen', () => {
    expect(countMarks(CHORDS)).toEqual({ chords: 12, harp: 0 });
    expect(countMarks(HARP)).toEqual({ chords: 0, harp: 28 });
  });
});

describe('Fassungen zusammenführen', () => {
  const r = mergeVersions(CHORDS, HARP);
  it('Akkord-Fassung hat mehr Zeilen: sie gibt Text und Abschnitte vor', () => {
    expect(r.base).toBe('chords');
    expect(r.matched).toBe(3);
    expect(r.chordpro).toContain('{start_of_verse: Strophe 2}');
  });
  it('Akkorde und Tabs über denselben Silben', () => {
    expect(lineWith(r.chordpro, 'In a cavern')).toBe('[C][4]In [4]a [4]ca[3]vern, [5]in [5]a [G][5]can[4]yon');
    expect(lineWith(r.chordpro, 'Oh my darling')).toBe('[C][-4]Oh [5]my [6]dar[6]ling, [-5]oh [5]my [G][-4]dar[-4]ling');
  });
  it('Strophe nur in der Akkord-Fassung: Tabs nach dem Schema von Strophe 1', () => {
    expect(lineWith(r.chordpro, 'Light she')).toBe('[C][4]Light [4]she [4]was [3]and [5]like [5]a [G][5]fai[4]ry');
    expect(lineWith(r.chordpro, 'Herring')).toBe('[C][4]Her[5]ring [6]bo[6]xes [G][-5]with[5]out [C][-4]top[-4]ses');
    expect(r.filled).toEqual(['Strophe 2']);
    expect(r.missing).toBe(0);
  });
  it('Liedkopf aus beiden Fassungen, Intro der Harp-Fassung vor Strophe 1', () => {
    const lines = r.chordpro.split('\n');
    expect(lines.slice(0, 4)).toEqual(['{title: Clementine}', '{artist: Traditional}', '{capo: 2}', '{harp: C}']);
    expect(r.chordpro.indexOf('[4] [4] [4] [3]') < r.chordpro.indexOf('{start_of_verse: Strophe 1}')).toBe(true);
    expect(r.chordpro).toContain('{start_of_part: Intro}\n[4] [4] [4] [3]\n{end_of_part}');
  });
  it('Harp-Fassung hat mehr Strophen: Akkorde nach dem Schema ergänzt', () => {
    const chords = '{title: X}\n\n[C]In a cavern, in a [G]canyon\n[C]Dwelt a miner [G]forty-[C]niner\n';
    const harp = `${HARP}\n[4]Light [4]she [4]was [3]and [5]like [5]a [5]fai[4]ry\n[4]Her[5]ring [6]bo[6]xes [-5]with[5]out [-4]top[-4]ses\n`;
    const m = mergeVersions(chords, harp);
    expect(m.base).toBe('harp');
    expect(lineWith(m.chordpro, 'Light')).toBe('[C][4]Light [4]she [4]was [3]and [5]like [5]a [G][5]fai[4]ry');
    expect(lineWith(m.chordpro, 'Herring')).toBe('[C][4]Her[5]ring [6]bo[6]xes [G][-5]with[5]out [C][-4]top[-4]ses');
  });
  it('Strophe in der Akkord-Fassung nur als Text: Akkorde wie in der Strophe davor', () => {
    const chords = CHORDS.replace('[C]Light she was and like a [G]fairy\n[C]Herring boxes [G]without [C]topses', 'Light she was and like a fairy\nHerring boxes without topses');
    const m = mergeVersions(chords, HARP);
    expect(lineWith(m.chordpro, 'Light')).toBe('[C][4]Light [4]she [4]was [3]and [5]like [5]a [G][5]fai[4]ry');
  });
  it('verrutschte Spalten aus dem Einfügen: Akkorde und Tabs landen trotzdem auf ihrer Silbe', () => {
    const m = mergeVersions('In a c[C]avern, in a canyon\n', '[4]In [4]a [4]cav[3]ern, [5]in [5]a [5]can[5]yon\n');
    expect(m.chordpro.trim()).toBe('[4]In [4]a [C][4]ca[3]vern, [5]in [5]a [5]can[5]yon');
  });
  it('fremde Klammern fallen weg: Tabs aus der Akkord-Fassung, Akkorde aus der Harp-Fassung', () => {
    const m = mergeVersions('[C]Oh my [4]darling\n', '[G][-4]Oh my [5]darling\n');
    expect(m.chordpro.trim()).toBe('[C][-4]Oh my [5]darling');
  });
});
