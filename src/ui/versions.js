// Frühere Fassungen: Was der Abgleich an einem Lied ersetzt hat, ansehen und zurückholen
// (sync/song-versions.js). Für ein Lied (Kontextmenü, Hinweis bei Konflikten) oder alle (Papierkorb).

import { lang, t } from '../i18n/index.js';
import { deriveSummary } from '../storage/repository.js';
import { fingerprint } from '../sync/song-versions.js';
import { readOnly, repo, versions } from './app-state.js';
import { $, closeOnBackdrop, el, toast } from './dom.js';
import { flushSave, openSong } from './song.js';

const dialog = $('#versions-dialog');
/** Datum und Uhrzeit kurz, z. B. „25. Dez., 18:09“. */
export const fmtTime = (iso) => new Date(iso).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
let shownIds = null; // null: alle Lieder

/**
 * Liedtext der Fassung; Zeilen, die im jetzigen Lied so nicht stehen, sind markiert.
 * @param {{chordpro: string}} v
 * @param {string} now  jetziger Liedtext
 * @returns {HTMLElement}
 */
export function versionText(v, now) {
  const have = new Set(String(now || '').split('\n').map((l) => l.trim()));
  return el('pre', { className: 'version-text' }, ...v.chordpro.trimEnd().split('\n').map((line) =>
    el('span', { className: line.trim() && !have.has(line.trim()) ? 'version-diff' : '', textContent: `${line}\n` })));
}

/**
 * Lied auf eine andere Fassung setzen; die jetzige wird vorher selbst aufgehoben. Gelöschte kommen dabei zurück.
 * @param {string} id
 * @param {{chordpro: string, transpose: number, accidentals: string, note: string}} v
 */
export async function applyVersion(id, v) {
  const now = (await repo.allRecords()).find((r) => r.id === id);
  if (!now) return;
  await versions.add([{ record: now, keep: true }]);
  if (now.deletedAt) await repo.restore(id);
  const { chordpro, transpose = 0, accidentals = 'auto', note = '' } = v;
  await repo.update(id, { chordpro, transpose, accidentals, note });
}

async function restore(id, v) {
  await flushSave();
  await applyVersion(id, v);
  await openSong(id);
  await render();
  toast(t('versions.restored', { title: deriveSummary(v.chordpro).title || t('list.untitled') }));
}

async function render() {
  const records = new Map((await repo.allRecords()).map((r) => [r.id, r]));
  const entries = (await versions.all())
    .filter((e) => records.has(e.id) && (!shownIds || shownIds.includes(e.id)))
    // was gerade gilt (z. B. eben wiederhergestellt), ist keine frühere Fassung
    .map((e) => ({ id: e.id, versions: e.versions.filter((v) => v.hash !== fingerprint(records.get(e.id))) }))
    .filter((e) => e.versions.length);
  $('#versions-body').replaceChildren(...entries.map(({ id, versions: list }) => {
    const now = records.get(id);
    return el('section', { className: 'version-song' },
      el('h3', { textContent: now.title || t('list.untitled') }, now.deletedAt ? el('small', { textContent: ` · ${t('menu.trash')}` }) : ''),
      ...list.map((v) => {
        const use = el('button', { type: 'button', textContent: t('trash.wiederherstellen'), hidden: readOnly });
        use.onclick = () => restore(id, v);
        return el('details', {},
          el('summary', {},
            el('span', { className: 'version-when', textContent: t('versions.from', { time: fmtTime(v.updatedAt) }) },
              el('small', { textContent: t(v.conflict ? 'versions.conflict' : 'versions.replaced', { time: fmtTime(v.savedAt) }) })),
            use),
          versionText(v, now.chordpro));
      }));
  }));
  if (!entries.length) $('#versions-body').append(el('p', { className: 'list-empty', textContent: t('versions.empty') }));
}

/**
 * Dialog „Frühere Fassungen“ öffnen.
 * @param {string[] | null} [ids]  nur diese Lieder; ohne Angabe alle mit früheren Fassungen
 */
export async function openVersions(ids = null) {
  await flushSave();
  shownIds = ids;
  await render();
  if (!dialog.open) dialog.showModal();
}

/**
 * Hinweis: Lieder wurden hier und auf einem anderen Gerät geändert; die ersetzte Fassung ist aufgehoben.
 * @param {string[]} ids
 */
export async function showConflict(ids) {
  const song = ids.length === 1 && (await repo.allRecords()).find((r) => r.id === ids[0]);
  toast(song ? t('versions.toastOne', { title: song.title || t('list.untitled') }) : t('versions.toastMany', { count: ids.length }), {
    action: t('versions.show'), ms: 15000, onAction: () => openVersions(ids),
  });
}

$('#trash-versions').onclick = () => {
  $('#trash-dialog').close();
  openVersions();
};
// Ältere Version aus Google Drive öffnen (ui/files.js erkennt sie und fragt, was zurück soll)
$('#versions-file').onclick = () => {
  dialog.close();
  $('#file-input').click();
};
closeOnBackdrop(dialog);
