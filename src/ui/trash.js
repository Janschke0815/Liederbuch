// Papierkorb: gelöschte Lieder wiederherstellen oder endgültig löschen.

import { lang, t } from '../i18n/index.js';
import { repo, versions } from './app-state.js';
import { $, el, closeOnBackdrop, toast } from './dom.js';
import { flushSave, openSong } from './song.js';

const dialog = $('#trash-dialog');
const fmtDate = (iso) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });

async function render() {
  const items = await repo.trash();
  $('#trash-list').replaceChildren(...items.map((s) => {
    const name = el('span', { className: 'book-name', textContent: s.title || t('list.untitled') },
      el('small', { textContent: t('trash.geloeschtAmFmtdateX', { fmtDate: fmtDate(s.deletedAt), x: s.artist ? ' · ' + s.artist : '' }) }));
    const restore = el('button', { type: 'button', textContent: t('trash.wiederherstellen') });
    restore.onclick = async () => {
      await repo.restore(s.id);
      await openSong(s.id);
      toast(t('trash.xWiederhergestellt', { x: s.title || t('list.untitled') }));
      render();
    };
    const purge = el('button', { type: 'button', textContent: t('trash.endgueltig'), className: 'danger' });
    purge.onclick = async () => {
      if (!confirm(t('trash.xEndgueltigLoeschenDas', { x: s.title || t('list.untitled') }))) return;
      await repo.purge(s.id);
      await versions.forget(s.id);
      render();
    };
    return el('li', {}, name, restore, purge);
  }));
  if (!items.length) $('#trash-list').append(el('li', { className: 'list-empty', textContent: t('trash.derPapierkorbIstLeer') }));
  $('#trash-empty').hidden = !items.length;
  $('#trash-restore-all').hidden = items.length < 2;
}

// Alle zurückholen (z. B. wenn ein Abgleich Lieder als gelöscht gemeldet hat): jetzige Zeit – gilt dann
// auch auf den anderen Geräten
$('#trash-restore-all').onclick = async () => {
  const items = await repo.trash();
  for (const s of items) await repo.restore(s.id);
  render();
  toast(t('trash.restoredN', { songs: t('list.count.songs', { count: items.length }) }));
};

$('#btn-trash').onclick = async () => {
  await flushSave();
  await render();
  dialog.showModal();
};
$('#trash-empty').onclick = async () => {
  const items = await repo.trash();
  if (!confirm(t('trash.lengthXEndgueltigLoeschen', { x: t('list.count.songs', { count: items.length }) }))) return;
  for (const s of items) {
    await repo.purge(s.id);
    await versions.forget(s.id);
  }
  render();
  toast(t('trash.papierkorbGeleert'));
};
closeOnBackdrop(dialog);
