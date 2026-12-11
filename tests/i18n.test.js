import { describe, it, expect } from './runner.js';
import { LANGUAGE_NAMES, SHARED, createT, format, loadLanguage, pickLanguage, translatePage, PAGE_ATTRS } from '../src/i18n/index.js';
import de from '../src/i18n/de.js';
import { isSampleSong, sampleSong } from '../src/sample.js';
import { describeNote } from '../src/core/abc-edit.js';
import { isDefaultPersonalName } from '../src/books.js';

// Mehrsprachigkeit (Fahrplan 36): Sprachwahl, t(), Seite übersetzen – und vor allem: fehlt irgendwo eine
// Übersetzung oder wird ein Schlüssel benutzt, den es nicht gibt?

/** Platzhalter eines Eintrags (bei Mehrzahl aus allen Formen, ohne {count}). */
const placeholders = (v) => {
  const texts = typeof v === 'object' ? Object.values(v) : [v];
  const names = new Set(texts.flatMap((x) => [...x.matchAll(/\{(\w+)\}/g)].map((m) => m[1])));
  if (typeof v === 'object') names.delete('count');
  return [...names].sort().join(',');
};

/** Tags in einem HTML-Text (Name und id) – müssen in jeder Sprache gleich sein, sonst fehlt z. B. ein Feld, das der Code füllt. */
const tagsOf = (v) => (typeof v === 'string' ? [...v.matchAll(/<(\/?[a-z]+)(?:[^>]*?\sid="([^"]*)")?[^>]*>/gi)].map((m) => m[1] + (m[2] ? '#' + m[2] : '')).join(' ') : '');

// Alle Quelltexte (Vite liest sie roh ein) – um die benutzten Schlüssel zu finden
const sources = import.meta.glob(['../src/**/*.js', '!../src/i18n/*.js'], { query: '?raw', import: 'default', eager: true });

describe('Mehrsprachigkeit', () => {
  it('wählt die Sprache: Einstellung, sonst Browser, sonst Englisch', () => {
    expect(pickLanguage('en', ['de-DE'])).toBe('en');
    expect(pickLanguage('', ['de-AT', 'en'])).toBe('de');
    expect(pickLanguage('', ['nl-NL', 'en-GB'])).toBe('en');
    expect(pickLanguage('', ['fr-FR', 'en-GB'])).toBe('fr');
    expect(pickLanguage('', ['es-MX'])).toBe('es');
    expect(pickLanguage('', ['nl-NL', 'de'])).toBe('de');
    expect(pickLanguage('', ['nl-NL'])).toBe('en');
    expect(pickLanguage('xx', [])).toBe('de');
  });

  it('vergleicht Tags in HTML-Texten', () => {
    expect(tagsOf('Liedinfo <span id="meta-summary" class="x"></span>')).toBe('span#meta-summary /span');
    expect(tagsOf('a <b>b</b> <code>c</code>')).toBe('b /b code /code');
  });

  it('setzt Platzhalter und wählt Einzahl/Mehrzahl', () => {
    const tr = createT({ a: 'Hallo {name}', n: { one: '1 Lied', other: '{count} Lieder' } }, { b: 'Ersatz' });
    expect(tr('a', { name: 'Anna' })).toBe('Hallo Anna');
    expect(tr('n', { count: 1 })).toBe('1 Lied');
    expect(tr('n', { count: 3 })).toBe('3 Lieder');
    expect(tr('b')).toBe('Ersatz');
    expect(tr('fehlt')).toBe('fehlt');
    expect(format('{a} {b}', { a: 1 })).toBe('1 {b}');
  });

  it('übersetzt markierte Texte einer Seite', () => {
    const box = document.createElement('div');
    box.innerHTML = '<button data-i18n="x" data-i18n-title="y">alt</button><input data-i18n-placeholder="z" data-i18n-aria="y"><p data-i18n-html="h"></p>';
    translatePage(box, createT({ x: 'Neu', y: 'Titel', z: 'Suchen', h: 'ganz <b>fett</b>' }));
    expect(box.querySelector('button').textContent).toBe('Neu');
    expect(box.querySelector('button').title).toBe('Titel');
    expect(box.querySelector('input').placeholder).toBe('Suchen');
    expect(box.querySelector('input').getAttribute('aria-label')).toBe('Titel');
    expect(box.querySelector('p b').textContent).toBe('fett');
  });

  for (const code of Object.keys(LANGUAGE_NAMES)) {
    if (code === 'de') continue;
    it(`${code}: alle Schlüssel übersetzt, keine überzähligen, gleiche Platzhalter und Tags`, async () => {
      const dict = await loadLanguage(code);
      const missing = Object.keys(de).filter((k) => !(k in dict));
      const extra = Object.keys(dict).filter((k) => !(k in de));
      const wrong = Object.keys(de).filter((k) => k in dict
        && (typeof de[k] !== typeof dict[k] || placeholders(de[k]) !== placeholders(dict[k]) || tagsOf(de[k]) !== tagsOf(dict[k])));
      expect({ missing, extra, wrong }).toEqual({ missing: [], extra: [], wrong: [] });
    });
  }

  it('index.html benutzt nur bekannte Schlüssel, Textschlüssel nur an Elementen ohne Kind-Elemente', async () => {
    const html = await (await fetch(new URL('../index.html', import.meta.url), { cache: 'no-store' })).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const unknown = [];
    for (const [attr] of PAGE_ATTRS) {
      for (const el of doc.querySelectorAll(`[${attr}]`)) if (!(el.getAttribute(attr) in de)) unknown.push(el.getAttribute(attr));
    }
    const withChildren = [...doc.querySelectorAll('[data-i18n]')].filter((el) => el.children.length).map((el) => el.dataset.i18n);
    expect({ unknown, withChildren }).toEqual({ unknown: [], withChildren: [] });
  });

  it('der Code benutzt nur bekannte Schlüssel', () => {
    const unknown = [];
    for (const [file, text] of Object.entries(sources)) {
      // t('schlüssel' …) – zusammengesetzte Schlüssel (`list.sortBy.${v}`) prüft der Test darunter
      for (const m of text.matchAll(/\bt\(\s*'([\w.-]+)'/g)) if (!(m[1] in de)) unknown.push(`${file}: ${m[1]}`);
    }
    expect(unknown).toEqual([]);
  });

  it('zusammengesetzte Schlüssel gibt es für alle Fälle', async () => {
    const { SORT_MODES, sortDirectionKey } = await import('../src/core/song-list.js');
    const keys = [];
    for (const mode of Object.keys(SORT_MODES)) {
      keys.push(`list.sortBy.${mode}`, `list.dir.${sortDirectionKey(mode)}`, `list.dir.${sortDirectionKey(mode, true)}`);
    }
    for (const s of ['off', 'idle', 'syncing', 'offline', 'auth', 'error']) keys.push(`sync.state.${s}`);
    for (const s of ['import', 'open', 'scan', 'share', 'print', 'live', 'export', 'trash', 'install', 'settings', 'keys']) keys.push(`toolbar.short.${s}`);
    const { CHORUS_STYLES } = await import('../src/settings/settings.js');
    for (const s of Object.keys(CHORUS_STYLES)) keys.push(`chorusStyle.${s}`);
    for (const len of ['whole', 'half', 'quarter', 'eighth', 'sixteenth', 'other']) keys.push(`note.${len}.note`, `note.${len}.rest`);
    for (const acc of ['sharp', 'flat', 'doubleSharp', 'doubleFlat', 'natural']) keys.push(`note.${acc}`);
    expect(keys.filter((k) => !(k in de))).toEqual([]);
  });

  it('Beispiellied: deutsche Fassung wie bisher, beide Sprachen werden erkannt', async () => {
    const old = await (await fetch(new URL('./fixtures/sample-de.txt', import.meta.url), { cache: 'no-store' })).text();
    expect(sampleSong(createT(de))).toBe(old);
    expect(isSampleSong(old)).toBe(true);
    const english = sampleSong(createT(await loadLanguage('en')));
    expect(english.includes('{start_of_verse: Verse 1}')).toBe(true);
    expect(isSampleSong(english)).toBe(true);
    expect(isSampleSong(old.replace('Amazing', 'Amazin'))).toBe(false);
  });

  it('Notennamen auf Deutsch (H, Fis)', () => {
    expect(describeNote('^F2', 1 / 8)).toBe('Fis – Viertelnote');
    expect(describeNote('B3', 1 / 8)).toBe('H – punktierte Viertelnote');
  });

  it('Datenschutzerklärung gibt es in jeder Sprache, mit Abschnitt #live', async () => {
    for (const code of Object.keys(LANGUAGE_NAMES)) {
      const dict = await loadLanguage(code);
      // nicht new URL(`…${x}`, import.meta.url): das schreibt Vite beim Ausliefern um
      const url = new URL(dict['privacy.href'], new URL('../', import.meta.url));
      const res = await fetch(url, { cache: 'no-store' });
      const html = await res.text();
      expect([code, url.pathname, res.status, html.includes('id="live"')]).toEqual([code, `/${dict['privacy.href']}`, 200, true]);
      expect((dict['live.alleGeraeteBrauchenInternet'].match(/href="([^"#]+)/) || [])[1]).toBe(dict['privacy.href']);
    }
  });

  it('Standardname des persönlichen Liederbuchs gilt in jeder Sprache als Standard', () => {
    expect([isDefaultPersonalName('Mein Liederbuch'), isDefaultPersonalName('My songbook'), isDefaultPersonalName('Band')]).toEqual([true, true, false]);
  });

  it('shared.js stimmt mit den Sprachdateien überein, jede Sprache hat einen Eintrag', async () => {
    expect(Object.keys(SHARED)).toEqual(Object.keys(LANGUAGE_NAMES));
    for (const code of Object.keys(LANGUAGE_NAMES)) {
      const dict = await loadLanguage(code);
      for (const [k, v] of Object.entries(SHARED[code])) expect([code, k, dict[k]]).toEqual([code, k, v]);
    }
  });

  it('Mehrzahl nach den Regeln der Sprache', () => {
    const n = { x: { one: '{count} chanson', other: '{count} chansons' } };
    expect([createT(n, {}, 'fr')('x', { count: 0 }), createT(n, {}, 'de')('x', { count: 0 })]).toEqual(['0 chanson', '0 chansons']);
  });
});
