// Akkord-Leiste über dem Texteditor: die Akkorde des Liedes und (heller) Vorschläge aus seiner Tonart.
// Ein Tipp fügt [G] an der Schreibmarke ein – steht die Marke schon in leeren Klammern [|], nur den Namen.
// So muss niemand Klammern und Akkordnamen tippen (Logik der Vorschläge: core/chord-suggest.js).

import { t } from '../i18n/index.js';
import { suggestChords } from '../core/chord-suggest.js';
import { readOnly, state } from './app-state.js';
import { $ } from './dom.js';
import { insertText } from './snippets.js';
import { editor } from './song.js';

const strip = $('#chord-strip');

/** Akkord an der Schreibmarke einfügen. */
function insertChord(name) {
  editor.focus();
  const at = editor.selectionStart;
  const inEmpty = editor.selectionStart === editor.selectionEnd && editor.value[at - 1] === '[' && editor.value[at] === ']';
  if (inEmpty) {
    insertText(name);
    editor.setSelectionRange(at + name.length + 1, at + name.length + 1); // hinter die Klammer
  } else insertText(`[${name}]`);
}

let lastSig = '';
/** Leiste zum aktuellen Liedtext neu füllen (nur wenn sich die Akkorde geändert haben). */
function render() {
  strip.hidden = !state.current || readOnly;
  if (strip.hidden) return;
  const { used, suggested } = suggestChords(editor.value);
  const sig = `${used}|${suggested}`;
  if (sig === lastSig) return;
  lastSig = sig;
  const button = (name, suggest) => {
    const b = Object.assign(document.createElement('button'), {
      type: 'button', className: `cs-chord${suggest ? ' cs-suggest' : ''}`, textContent: name,
      title: t(suggest ? 'chord-strip.suggestTitle' : 'chord-strip.title', { name }),
    });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // Schreibmarke im Editor behalten
    b.onclick = () => insertChord(name);
    return b;
  };
  strip.replaceChildren(
    Object.assign(document.createElement('span'), { className: 'cs-label', textContent: t('chord-strip.label') }),
    ...used.map((c) => button(c, false)),
    ...suggested.map((c) => button(c, true)),
  );
}

let timer;
editor.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(render, 300);
});
addEventListener('songopened', () => {
  lastSig = '';
  render();
});
render();
