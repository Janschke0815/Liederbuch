import { describe, it, expect } from './runner.js';
import { editDistance, fuzzyScore, fuzzyWords, tolerance, wordDistance } from '../src/core/fuzzy.js';
import { SongRepository } from '../src/storage/repository.js';
import { createMemoryStore } from '../src/storage/stores.js';
import { foldText } from '../src/core/text.js';

describe('Suche mit Tippfehlern: Wörter', () => {
  it('Abstand: falscher, fehlender, zusätzlicher und vertauschter Buchstabe zählen je 1', () => {
    expect(editDistance('grace', 'grase')).toBe(1);
    expect(editDistance('amazing', 'amazng')).toBe(1);
    expect(editDistance('hallo', 'halllo')).toBe(1);
    expect(editDistance('gerne', 'grene')).toBe(1);
    expect(editDistance('kitten', 'sitting', 1)).toBe(2); // über max: abgebrochen
  });

  it('kurze Wörter müssen stimmen, lange vertragen zwei Fehler', () => {
    expect([tolerance(3), tolerance(5), tolerance(9)]).toEqual([0, 1, 2]);
  });

  it('der Anfang eines Wortes reicht (man tippt noch), auch mit Fehler', () => {
    expect(wordDistance('amaz', 'amazing')).toBe(0);
    expect(wordDistance('amzi', 'amazing')).toBe(1);
  });

  it('jedes Suchwort muss passen', () => {
    const words = fuzzyWords(foldText('Bohemian Rhapsody Queen'));
    expect(fuzzyScore(['bohemien', 'rapsody'], words)).toBe(2);
    expect(fuzzyScore(['bohemien', 'beatles'], words)).toBe(null);
  });
});

describe('Suche mit Tippfehlern: Liederliste', () => {
  const make = async () => {
    const repo = new SongRepository(createMemoryStore());
    await repo.create('{title: Amazing Grace}\n{artist: John Newton}\nA[G]mazing grace');
    await repo.create('{title: Hallelujah}\n{artist: Leonard Cohen}\nI heard there was');
    await repo.create('{title: Country Roads}\n{artist: John Denver}\nAlmost heaven');
    return repo;
  };

  it('findet das Lied trotz Tippfehlern, als „ähnlich“ markiert', async () => {
    const repo = await make();
    const r = await repo.list({ query: 'Amazng Grase' });
    expect(r.map((s) => s.title)).toEqual(['Amazing Grace']);
    expect(r.fuzzyFrom).toBe(0);
    expect((await repo.list({ query: 'Leonhard Coen' })).map((s) => s.title)).toEqual(['Hallelujah']);
    expect((await repo.list({ query: 'almost heven' })).map((s) => s.title)).toEqual(['Country Roads']);
  });

  it('richtige Schreibweise: keine ähnlichen Treffer dazu', async () => {
    const r = await (await make()).list({ query: 'John' });
    expect(r.map((s) => s.title)).toEqual(['Amazing Grace', 'Country Roads']);
    expect(r.fuzzyFrom).toBe(undefined);
  });

  it('ganz anderes Wort findet nichts', async () => {
    expect((await (await make()).list({ query: 'Wonderwall' })).length).toBe(0);
  });
});
