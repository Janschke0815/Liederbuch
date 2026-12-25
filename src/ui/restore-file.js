// Lieder aus einer Abgleich-Datei zurückholen, z. B. aus einer älteren Version der Datei in Google Drive:
// zeigt, was darin anders ist als jetzt, und holt die ausgewählten Lieder zurück (formats/sync-file.js).

import { t } from '../i18n/index.js';
import { compareSyncFile } from '../formats/sync-file.js';
import { deriveSummary, EXPORT_FORMAT, EXPORT_VERSION } from '../storage/repository.js';
import { repo, services, state } from './app-state.js';
import { $, closeOnBackdrop, el, toast } from './dom.js';
import { flushSave, openSong } from './song.js';
import { applyVersion, fmtTime, versionText } from './versions.js';

const dialog = $('#restore-dialog');
const ok = $('#restore-ok');
const all = $('#restore-all');
let rows = []; // { item, box }

const titleOf = (item) => deriveSummary((item.kind === 'revived' ? item.now : item.record).chordpro).title || t('list.untitled');

function updateCount() {
  const n = rows.filter((r) => r.box.checked).length;
  ok.disabled = !n;
  ok.textContent = t('restore.ok', { count: n });
  all.checked = n > 0 && n === rows.length;
  all.indeterminate = n > 0 && n < rows.length;
}

/** Zeile zu einem Lied: Auswahl, was sich ändert, aufgeklappt der Text aus der Datei. */
function row(item) {
  const title = titleOf(item);
  const box = el('input', { type: 'checkbox', onchange: updateCount });
  box.setAttribute('aria-label', title);
  rows.push({ item, box });
  const { record, now, kind } = item;
  const detail = t(`restore.${kind}`, { file: record.updatedAt ? fmtTime(record.updatedAt) : '–', now: now?.updatedAt ? fmtTime(now.updatedAt) : '–' });
  const head = el('span', { className: 'version-when', textContent: title }, el('small', { textContent: detail }));
  if (kind === 'revived') return el('div', { className: 'restore-row' }, box, head);
  const body = [versionText(record, now?.deletedAt ? record.chordpro : now?.chordpro ?? record.chordpro)];
  if (kind === 'changed') {
    // was beim Zurückholen verschwindet
    const inFile = new Set(record.chordpro.split('\n').map((l) => l.trim()));
    const gone = now.chordpro.split('\n').filter((l) => l.trim() && !inFile.has(l.trim()));
    if (gone.length) body.push(el('p', { className: 'restore-gone', textContent: t('restore.gone') }), el('pre', { className: 'version-text', textContent: gone.join('\n') }));
  }
  return el('div', { className: 'restore-row' }, box, el('details', {}, el('summary', {}, head), ...body));
}

/**
 * Abgleich-Datei öffnen und fragen, welche Lieder zurückkommen sollen.
 * @param {string} name  Dateiname
 * @param {object} data  Inhalt der Datei
 */
export async function openRestoreFile(name, data) {
  // erst den neuesten Stand aus der Cloud holen, damit gegen das verglichen wird, was wirklich gilt
  await services.sync?.engine?.sync().catch(() => {});
  const r = compareSyncFile(data, await repo.allRecords());
  rows = [];
  const time = data.updatedAt ? fmtTime(data.updatedAt) : '–';
  $('#restore-summary').textContent = t('restore.summary', { name: r.bookName || name, time, same: t('list.count.songs', { count: r.same }) });
  $('#restore-foreign').hidden = !r.foreign;
  const items = r.items.sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
  $('#restore-list').replaceChildren(...items.map(row));
  if (!items.length) $('#restore-list').append(el('p', { className: 'list-empty', textContent: t('restore.nothing') }));
  $('#restore-all-row').hidden = items.length < 2;
  updateCount();
  dialog.showModal();
}

/** Ausgewähltes zurückholen. Was dabei ersetzt wird, steht danach unter „Frühere Fassungen“. */
async function restoreSelected() {
  const chosen = rows.filter((r) => r.box.checked).map((r) => r.item);
  if (!chosen.length) return;
  await flushSave();
  const missing = chosen.filter((i) => i.kind === 'missing').map((i) => i.record);
  if (missing.length) await repo.importData({ format: EXPORT_FORMAT, version: EXPORT_VERSION, songs: missing });
  for (const { id, kind, record } of chosen) {
    if (kind === 'revived') await repo.remove(id); // liegt dann im Papierkorb
    else if (kind !== 'missing') await applyVersion(id, record);
  }
  // geöffnetes Lied neu laden – es kann ersetzt oder gelöscht sein
  const id = state.current && (await repo.get(state.current.id)) ? state.current.id : (await repo.list())[0]?.id;
  await openSong(id);
  toast(t('restore.done', { count: chosen.length }), { ms: 6000 });
}

all.onchange = () => {
  for (const r of rows) r.box.checked = all.checked;
  updateCount();
};
ok.onclick = async () => {
  ok.disabled = true;
  dialog.close();
  await restoreSelected();
};
closeOnBackdrop(dialog);
