import { describe, it, expect } from './runner.js';
import { DeepMatcher, editDistance, fuzzyScore, fuzzyWords, phonetic, tolerance, withPairs, wordDistance } from '../src/core/fuzzy.js';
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

describe('Gründliche Suche (Enter)', () => {
  it('Klang: verschieden geschrieben, gleich gesprochen', () => {
    expect(phonetic('rhapsody')).toBe(phonetic('rapsodie'));
    expect(phonetic('phantom')).toBe(phonetic('fantom'));
    expect(phonetic('walzer')).toBe(phonetic('valser'));
    expect(phonetic('halleluja')).toBe(phonetic('hallelujah'));
  });

  it('mehr Tippfehler, fehlendes Leerzeichen, ein fehlendes Wort bei drei Suchwörtern', () => {
    const song = { head: withPairs(fuzzyWords('country roads john denver')), body: fuzzyWords('almost heaven west virginia') };
    expect(new DeepMatcher(['cuntri', 'rods']).score(song) !== null).toBe(true);
    expect(new DeepMatcher(['countryroads']).score(song)).toBe(0);
    expect(new DeepMatcher(['west', 'virginya', 'beatles']).score(song) !== null).toBe(true);
    expect(new DeepMatcher(['beatles', 'yesterday']).score(song)).toBe(null);
  });

  const make = async () => {
    const repo = new SongRepository(createMemoryStore());
    await repo.create('{title: Bohemian Rhapsody}\n{artist: Queen}\nIs this the real life');
    await repo.create('{title: Country Roads}\n{artist: John Denver}\nAlmost heaven, West Virginia');
    await repo.create('{title: Kein schöner Land}\nKein schöner Land in dieser Zeit');
    return repo;
  };

  it('findet, was die schnelle Suche nicht findet', async () => {
    const repo = await make();
    expect((await repo.list({ query: 'Bohemmien Rapsodie Kween' })).length).toBe(0);
    const r = await repo.list({ query: 'Bohemmien Rapsodie Kween', deep: true });
    expect(r[0].title).toBe('Bohemian Rhapsody');
    expect([r.fuzzyFrom, r.deep]).toEqual([0, true]);
    expect((await repo.list({ query: 'westvirginia', deep: true }))[0].title).toBe('Country Roads');
    expect((await repo.list({ query: 'diser zeid', deep: true }))[0].title).toBe('Kein schöner Land');
  });

  it('genaue Treffer bleiben, wie sie sind', async () => {
    const r = await (await make()).list({ query: 'Queen', deep: true });
    expect(r.map((s) => s.title)).toEqual(['Bohemian Rhapsody']);
    expect(r.deep).toBe(undefined);
  });
});
