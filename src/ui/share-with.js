// „Mit anderen teilen“: ein Einstieg, der zuerst fragt, ob die anderen mitbearbeiten (gemeinsames
// Liederbuch über Google Drive) oder nur lesen sollen (Abo) – und dann in den passenden bestehenden
// Ablauf führt (Cloud-Dialog „Mitglieder“, „Neues Liederbuch“, „Veröffentlichen …“).

import { t } from '../i18n/index.js';
import { book, readOnly, services } from './app-state.js';
import { $, closeOnBackdrop } from './dom.js';
import { openPublish } from './publish.js';
import { shareSong } from './share.js';

const dlg = $('#sharewith-dialog');

function showStep(two) {
  $('#sw-choose').hidden = two;
  $('#sw-step2').hidden = !two;
  $('#sw-back').hidden = !two;
  $('#sw-next').hidden = two;
}

function open() {
  $('#sw-book').textContent = book.name;
  $('#sw-readonly').hidden = !readOnly;
  for (const r of dlg.querySelectorAll('input[name="sw-mode"]')) r.disabled = readOnly;
  dlg.querySelector('input[name="sw-mode"][value="edit"]').checked = true;
  $('#sw-next').disabled = readOnly;
  showStep(false);
  if (!dlg.open) dlg.showModal();
}

/** Zweiter Schritt mit Text und Knöpfen [label, Aktion]. */
function step2(text, actions) {
  $('#sw-step2-text').textContent = text;
  $('#sw-step2-actions').replaceChildren(...actions.map(([label, action, primary]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, className: primary ? 'primary' : '' });
    b.onclick = () => {
      dlg.close();
      action();
    };
    return b;
  }));
  showStep(true);
}

function shareEditable() {
  const sync = services.sync;
  const { kind, connected, shared } = sync.shareState();
  if (kind === 'gdrive' && (connected || shared)) {
    dlg.close();
    sync.openCloud({ members: true }); // „Mitglieder“: E-Mail eingeben, einladen
    return;
  }
  if (kind === 'webdav' && connected) {
    step2(t('share-with.diesesLiederbuchLiegtAuf'), [
      [t('share-with.cloudEinstellungenOeffnen'), () => sync.openCloud(), true],
      [t('share-with.neuesGemeinsamesLiederbuchGoogle'), () => sync.openNewBook({ where: 'gdrive', copy: true })],
    ]);
    return;
  }
  const busy = connected && kind !== 'gdrive'; // z. B. mit Dropbox verbunden: erst trennen
  step2(busy
    ? t('share-with.gemeinsameLiederbuecherLaufenUeb')
    : t('share-with.gemeinsameLiederbuecherLaufenUeb2'), [
    [busy ? t('share-with.cloudEinstellungenOeffnen') : t('share-with.diesesBuchAufGoogle'), () => sync.openCloud({ provider: 'gdrive' }), true],
    [t('share-with.neuesGemeinsamesLiederbuchAnlege'), () => sync.openNewBook({ where: 'gdrive', copy: true })],
  ]);
}

$('#sw-next').onclick = () => {
  if (dlg.querySelector('input[name="sw-mode"]:checked').value === 'edit') return shareEditable();
  dlg.close();
  openPublish();
};
$('#sw-back').onclick = () => showStep(false);
$('#sw-song').onclick = () => {
  dlg.close();
  shareSong();
};
$('#sw-live').onclick = () => {
  dlg.close();
  services.live.open();
};
$('#btn-sharewith').onclick = open;
$('#sync-sharewith').onclick = () => {
  $('#books-dialog').close();
  open();
};
closeOnBackdrop('#sharewith-dialog');
