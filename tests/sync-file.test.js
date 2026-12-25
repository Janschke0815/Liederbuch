import { describe, it, expect } from './runner.js';
import { compareSyncFile, isSyncFile } from '../src/formats/sync-file.js';

const rec = (id, chordpro, extra = {}) => ({
  id, chordpro, transpose: 0, accidentals: 'auto', note: '', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-20T00:00:00.000Z', deletedAt: null, ...extra,
});
const file = (songs, extra = {}) => ({ format: 'liederbuch-sync', version: 2, songs, ...extra });

describe('Lieder aus einer Abgleich-Datei zurückholen: Vergleich', () => {
  it('nennt nur, was in der Datei anders ist', () => {
    const gone = { deletedAt: '2026-12-10T00:00:00.000Z' };
    const r = compareSyncFile(
      file([rec('gleich', 'la'), rec('anders', 'neu'), rec('fehlt', 'x'), rec('weg', 'y'), rec('zurück', 'z', gone), rec('beide', 'q', gone)],
        { book: [{ id: 'name', name: 'Lagerlieder' }] }),
      [rec('gleich', 'la', { updatedAt: '2026-12-25T00:00:00.000Z' }), rec('anders', 'alt'), rec('weg', 'y', gone), rec('zurück', 'z'), rec('beide', 'q', gone), rec('nur jetzt', 'n')],
    );
    expect(r.items.map((i) => `${i.id}:${i.kind}`)).toEqual(['anders:changed', 'fehlt:missing', 'weg:trashed', 'zurück:revived']);
    expect([r.same, r.bookName, r.foreign]).toEqual([1, 'Lagerlieder', false]);
  });

  it('alte Harp-Schreibweise und Windows-Zeilenenden sind kein Unterschied, Zurückgeholtes hat die neue', () => {
    const r = compareSyncFile(file([rec('a', '[-4]la\r\nlu'), rec('b', '[-4]neu\r\nlu')]), [rec('a', '[*-4]la\nlu'), rec('b', '[*-4]alt\nlu')]);
    expect(r.items.map((i) => i.record.chordpro)).toEqual(['[*-4]neu\nlu']);
  });

  it('erkennt fremde Liederbücher und ungültige Dateien', () => {
    expect(compareSyncFile(file([rec('x', 'x')]), [rec('y', 'y')]).foreign).toBe(true);
    expect(compareSyncFile(file([rec('x', 'x')]), []).foreign).toBe(false);
    expect(isSyncFile({ format: 'liederbuch', songs: [] })).toBe(false);
    for (const bad of [file(null), file([], { version: 99 })]) {
      let err = null;
      try { compareSyncFile(bad, []); } catch (e) { err = e; }
      expect(Boolean(err)).toBe(true);
    }
  });
});
