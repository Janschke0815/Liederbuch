import { describe, it, expect } from './runner.js';
import { transposeChordPro, chordproToText } from '../src/formats/export-text.js';
import { ugToChordPro } from '../src/formats/ug-import.js';

describe('Lied teilen: Text', () => {
  it('transponiert Akkorde und Tonart im ChordPro-Text, Anmerkungen bleiben', () => {
    const src = '{title: X}\n{key: G}\n[G]la [C]li [*leise]lo';
    expect(transposeChordPro(src, 2)).toBe('{title: X}\n{key: A}\n[A]la [D]li [*leise]lo');
    expect(transposeChordPro(src, 0)).toBe(src);
  });

  it('Akkorde über dem Text an der richtigen Spalte', () => {
    const txt = chordproToText('{title: Clementine}\n{start_of_chorus}\nOh my [C]darling, oh my [G]darling\n{end_of_chorus}');
    expect(txt).toBe('Clementine\n\n[Refrain]\n      C              G\nOh my darling, oh my darling\n');
  });

  it('überlappende Akkorde schieben den Text, Rundreise mit dem Import', () => {
    const txt = chordproToText('[Am][G]Hey [C]du');
    expect(txt).toBe('Am G   C\n   Hey du\n');
    const back = ugToChordPro(chordproToText('Oh my [C]darling, oh my [G]darling'));
    expect(back.trim()).toBe('Oh my [C]darling, oh my [G]darling');
  });
});

describe('Akkorde über Gitarren-Tabs beim Teilen', () => {
  const src = '{key: G}\n{sot}\nG       [C]\ne|---3---0---|\n{eot}';
  it('ChordPro transponiert: Akkordzeile mit, Tab-Zeile unverändert, Klammern bleiben', () => {
    expect(transposeChordPro(src, 2)).toBe('{key: A}\n{sot}\nA       [D]\ne|---3---0---|\n{eot}');
  });
  it('ohne Transposition bleibt der Text genau gleich', () => {
    expect(transposeChordPro(src, 0)).toBe(src);
  });
  it('als Text: Akkorde transponiert über dem Tab', () => {
    expect(chordproToText(src, 2)).toContain('A       D\ne|---3---0---|');
  });
});

describe('Lied teilen als Text: Intro ohne Text, Harp-Tabs in eigener Zeile', () => {
  const src = '{title: X}\n{start_of_part: Intro}\n[G][4] [-4] [5] [C][-5] | [G][6]\n{end_of_part}';
  it('Akkorde über den Tabs an derselben Stelle', () => {
    expect(chordproToText(src, 0, 'auto', { harpLayout: 'split' })).toContain('G      C    G\n4 -4 5 -5 | 6');
  });
  it('ohne Leerzeichen dazwischen: jeder Tab eine Stelle, Akkord über seinem Tab', () => {
    expect(chordproToText('[4][-4][G][5][-5][C][6]', 0, 'auto', { harpLayout: 'split' })).toBe('     G    C\n4 -4 5 -5 6\n');
  });
  it('lässt sich wieder einfügen', () => {
    const back = ugToChordPro(chordproToText(src, 0, 'auto', { harpLayout: 'split' }));
    expect(back).toContain('[G][*4] [*-4] [*5] [C][*-5] | [G][*6]');
  });
});
