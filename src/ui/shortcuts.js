// Alle Tastenkürzel an einer Stelle: Daraus entstehen die Tasten-Abfrage (app-keys.js,
// play-mode.js) und die Übersicht im Dialog „Tastenkürzel“. Wer ein Kürzel ändert, ändert es nur hier
// (und im README).
//
// keys:  was gedrückt wird – 'Mod+k' (Strg bzw. ⌘), 'Alt+s', 'f', '+', 'PageDown', ' ' (Leertaste) …
//        Buchstaben ohne Rücksicht auf Groß-/Kleinschreibung.
// show:  so steht es in der Übersicht (Tasten durch Leerzeichen getrennt, '/' für „oder“)
// id:    Name der Aktion; null = wird woanders erledigt und steht nur in der Übersicht
// song:  nur wenn ein Lied geöffnet ist

import { t } from '../i18n/index.js';

export const SHORTCUTS = {
  app: [
    { id: 'search', keys: ['Mod+k'], show: `${t('key.ctrl')}+K`, label: t('shortcuts.suchen') },
    { id: 'save', keys: ['Mod+s'], show: `${t('key.ctrl')}+S`, label: t('shortcuts.speichernPassiertAuchAutomatisch') },
    { id: 'undo', keys: ['Mod+z'], show: `${t('key.ctrl')}+Z`, label: t('shortcuts.rueckgaengigLiedtextAuchAkkord') },
    { id: 'redo', keys: ['Mod+y'], show: `${t('key.ctrl')}+Y`, label: t('shortcuts.wiederholenAuchStrgUmschalt') },
    { id: 'print', keys: ['Mod+p'], show: `${t('key.ctrl')}+P`, label: t('print.druckenPdf') },
    { id: 'focus', keys: ['Mod+e'], show: `${t('key.ctrl')}+E`, label: t('shortcuts.editorEinAusblenden') },
    { id: 'listPane', keys: ['Mod+b'], show: `${t('key.ctrl')}+B`, label: t('shortcuts.liederlisteEinAusblenden') },
    { id: null, keys: [], show: `${t('key.ctrl')}+V`, label: t('shortcuts.textEinfuegenAusserhalbDes') },
    { id: null, keys: [], show: 'Enter', label: t('shortcuts.imDialogBestaetigenRoter') },
    { id: null, keys: [], show: `${t('key.ctrl')}+Enter`, label: t('shortcuts.imDialogMitGrossem') },
    { id: 'play', keys: ['f'], show: 'F', label: t('common.spielmodus'), song: true },
    { id: 'metronome', keys: ['m'], show: 'M', label: t('shortcuts.metronomAnAus'), song: true },
    { id: 'up', keys: ['+', '='], show: '+ / −', label: t('preview.transponieren'), song: true },
    { id: 'down', keys: ['-'], show: null, label: '', song: true },
    { id: null, keys: [], show: '↑ / ↓', label: t('shortcuts.inDerListeVorheriges') },
    { id: null, keys: [], show: t('key.del'), label: t('shortcuts.inDerListeLied') },
    { id: 'help', keys: ['?'], show: '?', label: t('shortcuts.dieseUebersicht') },
  ],
  play: [
    { id: 'pageDown', keys: ['PageDown', 'ArrowDown'], show: t('shortcuts.bild'), label: t('shortcuts.weiterblaetternAmEndeNaechstes') },
    { id: 'pageUp', keys: ['PageUp', 'ArrowUp'], show: t('shortcuts.bild2'), label: t('shortcuts.zurueckblaettern') },
    { id: 'next', keys: ['ArrowRight'], show: '→ / ←', label: t('shortcuts.naechstesVorherigesLiedZweispalt') },
    { id: 'prev', keys: ['ArrowLeft'], show: null, label: '' },
    { id: 'toggle', keys: [' ', 'Enter'], show: t('shortcuts.leertaste'), label: t('shortcuts.automatischScrollenAnAus') },
    { id: 'slower', keys: ['<', ','], show: '< / >', label: t('shortcuts.langsamerSchneller') },
    { id: 'faster', keys: ['>', '.'], show: null, label: '' },
    { id: 'bigger', keys: ['+', '='], show: '+ / −', label: t('shortcuts.schriftGroesserKleiner') },
    { id: 'smaller', keys: ['-'], show: null, label: '' },
    { id: 'chords', keys: ['a'], show: 'A', label: t('shortcuts.gitarrenAkkordeEinAus') },
    { id: 'diagrams', keys: ['g'], show: 'G H T', label: t('shortcuts.griffbilderHarpTabsGitarren') },
    { id: 'harp', keys: ['h'], show: null, label: '' },
    { id: 'tabs', keys: ['t'], show: null, label: '' },
    { id: 'columns', keys: ['s'], show: 'S', label: 'zweispaltig' },
    { id: 'night', keys: ['n'], show: 'N', label: t('shortcuts.nachtmodus') },
    { id: 'metronome', keys: ['m'], show: 'M', label: t('shortcuts.metronom') },
    { id: 'exit', keys: ['Escape'], show: t('shortcuts.esc'), label: 'beenden' },
  ],
  // Prüfansicht „Noten prüfen“ nach dem Lesen eines Notenblatts (ui/omr-review.js)
  omr: [
    { id: 'prev', keys: ['ArrowLeft'], show: '← / →', label: t('shortcuts.vorherigeNaechsteNote') },
    { id: 'next', keys: ['ArrowRight'], show: null, label: '' },
    { id: 'up', keys: ['ArrowUp'], show: '↑ / ↓', label: t('shortcuts.noteHoeherTiefer') },
    { id: 'down', keys: ['ArrowDown'], show: null, label: '' },
    { id: 'len8', keys: ['1'], show: '1 2 4 8 6', label: t('shortcuts.ganzeHalbeViertelAchtel') },
    { id: 'len4', keys: ['2'], show: null, label: '' },
    { id: 'len2', keys: ['4'], show: null, label: '' },
    { id: 'len1', keys: ['8'], show: null, label: '' },
    { id: 'len0.5', keys: ['6'], show: null, label: '' },
    { id: 'dot', keys: ['.'], show: '.', label: t('shortcuts.punktAnAus') },
    { id: 'sharp', keys: ['#'], show: '# B N', label: t('shortcuts.kreuzBAufloeser') },
    { id: 'flat', keys: ['b'], show: null, label: '' },
    { id: 'natural', keys: ['n'], show: null, label: '' },
    { id: 'rest', keys: ['p'], show: 'P', label: t('shortcuts.notePause') },
    { id: 'insert', keys: [t('shortcuts.insert'), '+'], show: '+', label: t('shortcuts.noteDanachEinfuegen') },
    { id: 'bar', keys: ['|'], show: '|', label: t('shortcuts.taktstrichDanach') },
    { id: 'delete', keys: ['Delete', 'Backspace'], show: t('key.del'), label: t('shortcuts.loeschen') },
  ],
  // Bausteine über dem Editor (id = data-snippet), nur wenn das Textfeld den Fokus hat
  editor: [
    { id: 'chord', keys: ['Alt+a'], show: 'Alt+A', label: t('shortcuts.akkord') },
    { id: 'verse', keys: ['Alt+s'], show: 'Alt+S', label: t('editor.strophe') },
    { id: 'chorus', keys: ['Alt+r'], show: 'Alt+R', label: t('editor.refrain') },
    { id: 'bridge', keys: ['Alt+b'], show: 'Alt+B', label: t('shortcuts.bridge') },
    { id: 'tab', keys: ['Alt+t'], show: 'Alt+T', label: 'Gitarren-Tab' },
    { id: 'abc', keys: ['Alt+n'], show: 'Alt+N', label: t('shortcuts.notesAbc') },
    { id: 'repeat', keys: ['Alt+c'], show: 'Alt+C', label: t('shortcuts.refrainWiederholenChorus') },
    { id: 'times', keys: ['Alt+w'], show: 'Alt+W', label: t('shortcuts.wiederholen2NochmalOefter') },
    { id: 'comment', keys: ['Alt+h'], show: 'Alt+H', label: t('editor.hinweis') },
  ],
};

/** Anzeige des ersten Kürzels zu einer Aktion (z. B. 'Alt+S') oder ''. */
export function shortcutLabel(list, id) {
  return list.find((s) => s.id === id)?.show || '';
}

/** Passt der Tastendruck zu 'Mod+k', 'Alt+s', 'f', 'PageDown' …? */
export function keyMatches(e, spec) {
  const mod = e.ctrlKey || e.metaKey;
  const wantMod = spec.startsWith('Mod+');
  const wantAlt = spec.startsWith('Alt+');
  const key = wantMod || wantAlt ? spec.slice(4) : spec;
  if (mod !== wantMod || !!e.altKey !== wantAlt) return false;
  // Mit Alt liefert e.key auf dem Mac Sonderzeichen (Alt+S = ß): dann zählt die Taste (e.code)
  if (wantAlt && key.length === 1 && e.code === `Key${key.toUpperCase()}`) return true;
  return key.length === 1 ? e.key.toLowerCase() === key.toLowerCase() : e.key === key;
}

/** Erstes Kürzel aus der Liste, das zum Tastendruck passt (oder null). */
export function findShortcut(e, list) {
  return list.find((s) => s.id && s.keys.some((k) => keyMatches(e, k))) || null;
}

/** Tabelle für die Übersicht (nur Einträge mit show). */
export function shortcutTable(list) {
  const table = document.createElement('table');
  table.className = 'keys-table';
  for (const s of list.filter((x) => x.show)) {
    const keys = document.createElement('td');
    const kbd = (tv) => Object.assign(document.createElement('kbd'), { textContent: tv });
    s.show.split(' ').forEach((part, i) => {
      if (i) keys.append(' ');
      if (part === '/') keys.append('/');
      else if (part.length > 1 && part.includes('+')) {
        // Kombination: „Strg+K“ -> [Strg]+[K]
        part.split('+').forEach((p, j) => (j ? keys.append('+', kbd(p)) : keys.append(kbd(p))));
      } else keys.append(kbd(part));
    });
    const row = table.insertRow();
    row.append(keys, Object.assign(document.createElement('td'), { textContent: s.label }));
  }
  return table;
}
