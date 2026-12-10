// Kleine Hilfen für die Oberfläche – von allen ui-Modulen gemeinsam genutzt.

/** Erstes passendes Element (CSS-Selektor). */
export const $ = (sel, root = document) => root.querySelector(sel);
/** Alle passenden Elemente als Array. */
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Element mit Eigenschaften anlegen: el('li', { className: 'x', textContent: 'y' }, kind1, kind2) */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  if (children.length) node.append(...children);
  return node;
}

/** Knopf mit Text: textButton('Öffnen', () => …, 'danger') */
export const textButton = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });

/** Text mit optionaler kleiner zweiter Zeile: textSpan('book-name', 'Name', 'Google Drive') */
export const textSpan = (className, text, small) =>
  el('span', { className, textContent: text }, ...(small ? [el('small', { textContent: small })] : []));

/** Schmale Ansicht (Handy): dieselbe Grenze wie in den CSS-Dateien. */
export const isMobile = () => matchMedia('(max-width: 760px)').matches;

/** Steht der Cursor in einem Eingabefeld? (Dann keine Ein-Tasten-Kürzel.) */
export const isTyping = (node) => Boolean(node) && (node.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName));

/** Liegt etwas über der Hauptansicht (Dialog, Druckvorschau, Spielmodus)? */
export const anyDialogOpen = () =>
  Boolean($('dialog[open]')) || !$('#print-view').hidden || !$('#play-view').hidden;

let toastTimer;

// Offene Dialoge (showModal) und der Vollbild-Spielmodus liegen in der obersten Ebene des Browsers –
// darüber kommt kein normales Element, egal mit welchem z-index. Die Meldung ist darum ein Popover
// (ebenfalls oberste Ebene, zuletzt geöffnet = vorn). Bei offenem Dialog hängt sie in diesem Dialog,
// sonst wäre ihr Knopf („Rückgängig“) dort nicht anklickbar; schließt der Dialog, wandert sie zurück.
const canPopover = (el) => typeof el.showPopover === 'function';
const popoverOpen = (el) => {
  try {
    return el.matches(':popover-open');
  } catch {
    return false;
  }
};

function hideToast(box) {
  box.hidden = true;
  if (canPopover(box) && popoverOpen(box)) box.hidePopover();
}

function showToast(box) {
  box.hidden = false;
  if (!canPopover(box)) return;
  const modal = [...document.querySelectorAll('dialog[open]')].filter((d) => {
    try {
      return d.matches(':modal');
    } catch {
      return true;
    }
  }).at(-1);
  const host = modal || document.body;
  if (popoverOpen(box)) box.hidePopover(); // neu öffnen = wieder ganz nach vorn
  if (box.parentNode !== host) host.append(box);
  box.showPopover();
}

// Dialog geht zu, während die Meldung darin hängt: zurück in die Seite, damit sie lesbar bleibt
// („close“ steigt nicht auf – daher in der Einfangphase)
document.addEventListener('close', (e) => {
  const box = document.getElementById('toast');
  if (!box || !(e.target instanceof HTMLDialogElement) || !e.target.contains(box)) return;
  const visible = !box.hidden;
  if (popoverOpen(box)) box.hidePopover();
  document.body.append(box);
  if (visible) showToast(box);
}, true);

/** Kurze Meldung unten, immer vorn (auch über Dialogen); optional mit Knopf (z. B. "Rückgängig"). */
export function toast(msg, { action, onAction, ms = 3500 } = {}) {
  const box = $('#toast');
  const btn = $('#toast-action');
  $('#toast-text').textContent = msg;
  btn.hidden = !action;
  btn.textContent = action || '';
  btn.onclick = async () => {
    hideToast(box);
    await onAction?.();
  };
  showToast(box);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hideToast(box), action ? Math.max(ms, 6000) : ms);
}

/**
 * Dialog öffnen und auf die Antwort warten: den `value` des gedrückten Knopfes
 * (<button value="…"> in <form method="dialog">), bei Esc/Abbruch 'cancel'.
 *   const wahl = await ask('#dup-dialog');
 */
export function ask(dialog) {
  const d = typeof dialog === 'string' ? $(dialog) : dialog;
  d.returnValue = '';
  d.showModal();
  return new Promise((resolve) => d.addEventListener('close', () => resolve(d.returnValue || 'cancel'), { once: true }));
}

/** Gemeinsamer kleiner Dialog für askConfirm/askText vorbereiten und auf die Antwort warten. */
function askDialog({ title, text = '', ok = 'OK', input = null }) {
  const d = $('#ask-dialog');
  $('#ask-title').textContent = title;
  $('#ask-text').textContent = text;
  $('#ask-text').hidden = !text;
  $('#ask-ok').textContent = ok;
  $('#ask-ok').className = 'primary'; // Hauptknopf ist schon rot – auch bei „gefährlichen“ Aktionen
  const field = $('#ask-input');
  field.hidden = input === null;
  field.value = input ?? '';
  const answer = ask(d);
  if (input !== null) {
    field.focus();
    field.select();
  } else $('#ask-ok').focus();
  return answer;
}

/**
 * Rückfrage im Stil der App (statt confirm()).
 * @param {string} title  z. B. „„Band“ entfernen?“
 * @param {{text?: string, ok?: string, danger?: boolean}} [opts]  ok: Beschriftung des Knopfs
 * @returns {Promise<boolean>}
 */
export async function askConfirm(title, opts = {}) {
  return (await askDialog({ title, ...opts })) === 'ok';
}

/**
 * Text abfragen im Stil der App (statt prompt()).
 * @param {string} title
 * @param {string} [value]  Vorgabe
 * @param {{text?: string, ok?: string}} [opts]
 * @returns {Promise<string|null>}  null bei Abbrechen
 */
export async function askText(title, value = '', opts = {}) {
  const r = await askDialog({ title, input: value, ...opts });
  return r === 'ok' ? $('#ask-input').value : null;
}

/**
 * Der Hauptknopf (.primary), der zu einem Element im Dialog gehört: der nächstgelegene sichtbare
 * und nicht gesperrte – im Cloud-Dialog z. B. „Anlegen“ beim Namensfeld, sonst „Verbinden“ unten.
 */
export function primaryButtonFor(node) {
  const dialog = node.closest?.('dialog');
  if (!dialog) return null;
  const usable = (b) => !b.disabled && !b.hidden && b.offsetParent !== null;
  for (let n = node; n && dialog.contains(n); n = n.parentElement) {
    const b = [...n.querySelectorAll('button.primary')].find(usable);
    if (b) return b;
  }
  return null;
}

// Enter bestätigt Dialoge mit dem Hauptknopf. Ohne das drückt der Browser den *ersten* Knopf des
// Formulars – und das ist meist „Abbrechen“. In mehrzeiligen Feldern bleibt Enter ein Zeilenumbruch,
// dort bestätigt Strg+Enter. Felder mit eigener Enter-Taste (preventDefault) haben Vorrang.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey) return;
  const t = e.target;
  if (!t.closest?.('dialog[open]')) return;
  if (/^(BUTTON|A|SUMMARY)$/.test(t.tagName)) return; // ein Knopf reagiert selbst auf Enter
  if (t.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
  const primary = primaryButtonFor(t);
  if (!primary) return;
  e.preventDefault();
  primary.click();
});

/** Klick auf den abgedunkelten Rand neben dem Dialog schließt ihn. */
export function closeOnBackdrop(...dialogs) {
  for (const d of dialogs.map((x) => (typeof x === 'string' ? $(x) : x))) {
    d.addEventListener('click', (e) => e.target === d && d.close('cancel'));
  }
}
if ($('#ask-dialog')) closeOnBackdrop('#ask-dialog');

/** Datei herunterladen (Text oder Blob). */
export function download(name, data, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
