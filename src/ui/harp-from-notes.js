// „Harp“ am Notenabschnitt der Vorschau: Melodie in Mundharmonika-Tabs umwandeln (core/harp-melody.js).
// Der Dialog schlägt die passende Harp vor, zeigt das Ergebnis und fügt es als eigenen Abschnitt
// hinter die Noten in den Liedtext ein (mit Rückgängig im Editor).

import { t } from '../i18n/index.js';
import { abcChords } from '../core/abc.js';
import { harpTabsFromAbc, rankHarpKeys } from '../core/harp-melody.js';
import { prefs } from '../prefs.js';
import { parseChordPro } from '../core/chordpro.js';
import { renderSong } from '../render/song-view.js';
import { applySettings, loadSettings } from '../settings/settings.js';
import { readOnly, state } from './app-state.js';
import { $, closeOnBackdrop, el, toast } from './dom.js';
import { insertText } from './snippets.js';
import { editor, preview } from './song.js';
import { editSong } from './song-actions.js';

const dlg = $('#harp-dialog');
let current = null; // { abc, index, transpose }

/** Kurzbeschreibung einer Harp für die Auswahl: „alles ohne Bending“, „3 Bendings“, „2 Töne fehlen“. */
function describe(r) {
  const parts = [];
  if (r.missing) parts.push(`${r.missing} ${r.missing === 1 ? t('harp-from-notes.tonFehlt') : t('harp-from-notes.toeneFehlen')}`);
  if (r.bends) parts.push(t('harp-from-notes.bendsBendingX', { bends: r.bends, x: r.bends === 1 ? '' : 's' }));
  if (r.overs) parts.push(t('harp-from-notes.oversOverblowX', { overs: r.overs, x: r.overs === 1 ? '' : 's' }));
  return parts.join(', ') || t('harp-from-notes.allesOhneBending');
}

function result() {
  const chords = !$('#harp-chords-row').hidden && $('#harp-chords').checked;
  return harpTabsFromAbc(current.abc, Number($('#harp-key').value), current.transpose, { chords });
}

function showResult() {
  const r = result();
  const name = $('#harp-key').selectedOptions[0]?.dataset.name;
  const octave = { 12: t('harp-from-notes.eineOktaveHoeherAls'), 24: t('harp-from-notes.zweiOktavenHoeherAls'), '-12': t('harp-from-notes.eineOktaveTieferAls'), '-24': t('harp-from-notes.zweiOktavenTieferAls') }[r.octave] || '';
  $('#harp-info').textContent = t('harp-from-notes.countToeneAufDer', { count: r.count, name, octave, x: r.missing ? t('harp-from-notes.gibtEsAufDieser') : '' });
  const box = $('#harp-preview');
  // Akkorde wie im Lied: transponiert, ♯/♭ nach Einstellung (die Tabs selbst werden nie transponiert)
  const settings = loadSettings();
  applySettings(box, { ...settings, showHarp: true, showChords: true });
  const opts = { transpose: current.transpose, accidentals: state.current?.accidentals };
  box.replaceChildren(renderSong(parseChordPro(r.text || ' '), opts).querySelector('.song-body'));
}

/** Dialog für den index-ten Notenabschnitt des geöffneten Liedes. */
function open(abc, index) {
  current = { abc, index, transpose: state.current?.transpose || 0 };
  const ranked = rankHarpKeys(abc, current.transpose);
  $('#harp-key').replaceChildren(...ranked.map((r, i) => {
    const o = new Option(t('harp-from-notes.nameHarpDescribeX', { name: r.name, describe: describe(r), x: i === 0 ? t('harp-from-notes.recommended') : '' }), String(r.key));
    o.dataset.name = r.name;
    return o;
  }));
  // „Akkorde mitnehmen“ nur, wenn über den Noten Akkorde stehen; die Wahl merkt sich die App
  $('#harp-chords-row').hidden = !abcChords(abc).length;
  $('#harp-chords').checked = prefs.get('harpChords');
  showResult();
  dlg.showModal();
}
$('#harp-key').onchange = showResult;
$('#harp-chords').onchange = () => {
  prefs.set('harpChords', $('#harp-chords').checked);
  showResult();
};

/** Ende des index-ten Notenabschnitts im Liedtext (Position hinter der Zeile {end_of_abc}). */
function afterAbcBlock(text, index) {
  const re = /^[ \t]*\{\s*(end_of_abc|eoa)\s*\}[^\n]*$/gim;
  let m;
  let n = 0;
  while ((m = re.exec(text))) {
    if (n++ === index) return m.index + m[0].length;
  }
  return text.length;
}

$('#harp-ok').onclick = (e) => {
  e.preventDefault();
  const r = result();
  const name = $('#harp-key').selectedOptions[0]?.dataset.name;
  dlg.close();
  editSong(); // Editor zeigen, damit Einfügen und Rückgängig dort passieren
  const at = afterAbcBlock(editor.value, current.index);
  editor.setSelectionRange(at, at);
  const block = `\n\n{start_of_part: Melodie (${name}-Harp)}\n${r.text}\n{end_of_part}`;
  insertText(block, 2, block.length);
  toast(t('harp-from-notes.harpTabsFuerDie', { name, x: r.missing ? t('harp-from-notes.missingToeneGibtEs', { missing: r.missing }) : '' }));
};
closeOnBackdrop(dlg);

// Knopf „Harp“ neben ▶ an jedem Notenabschnitt der Vorschau (nicht in Abos, Druck, Spielmodus)
addEventListener('previewrendered', () => {
  if (readOnly) return;
  preview.querySelectorAll('.block--abc').forEach((section, index) => {
    const label = section.querySelector('.block-label');
    const score = section.querySelector('.abc-score');
    if (!label || !score || label.querySelector('.abc-harp')) return;
    const btn = el('button', { type: 'button', className: 'abc-harp', textContent: t('chord-tap.harp'), title: t('harp-from-notes.melodieAlsMundharmonikaTabs') });
    btn.onclick = (e) => {
      e.stopPropagation();
      if (!score.dataset.abc) return toast(t('harp-from-notes.keineNotenGefunden'));
      open(score.dataset.abc, index);
    };
    label.append(btn);
  });
});
