// Liederbücher: Auswahl in der Kopfleiste (mit Optionen per Rechtsklick), Dialog „Liederbücher“
// (Liste, Umbenennen, Entfernen, Abo-Angaben) und „Neues Liederbuch“. Der Abgleich mit der Cloud steht
// in sync-ui.js – das richtet diesen Teil ein und reicht über `cloud` herein, was es dafür braucht.

import { lang, t } from './i18n/index.js';
import {
  listBooks, setActiveBook, addBook, renameBook, removeBook, bookKey, homeBook, isPersonalHidden, PERSONAL,
  removePersonal, restorePersonal, ALL, hasAllBooks,
} from './books.js';
import { prefs } from './prefs.js';
import { SongRepository } from './storage/repository.js';
import { deleteBookData, openIdbStore } from './storage/stores.js';
import { rememberRename } from './sync/book-name.js';
import { connectedVia, syncKindOf, webdavOf } from './sync/book-settings.js';
import { showMenu } from './context-menu.js';
import { $, askConfirm, askText, el, textButton, textSpan } from './ui/dom.js';

const fmtWhen = (iso) => (iso ? new Date(iso).toLocaleString(lang, { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–');

/** Name in Auswahl und Menü: „(nur lesen)“ bzw. 👥 für gemeinsame Bücher. */
const bookLabel = (b) => (b.all ? b.name : b.abo || b.readOnly ? t('books-ui.nameNurLesen', { name: b.name }) : b.shared ? `${b.name} 👥` : b.name);

/** Wo ein Liederbuch abgeglichen wird, kurz (für die Liste). */
function whereOf(b) {
  if (b.abo) return t('books-ui.abonniertNurLesen');
  const account = localStorage.getItem(bookKey(b, 'gdrive.account'));
  if (b.shared) return t('books-ui.gemeinsamGoogleDriveX', { x: b.readOnly ? t('books-ui.nurLesen') : '', x2: account ? ` · ${account}` : '' });
  const k = connectedVia(b);
  if (k !== syncKindOf(b)) return t('books-ui.nurAufDiesemGeraet');
  if (k === 'webdav') {
    let host = '';
    try {
      host = new URL(webdavOf(b).url).host;
    } catch {
      /* egal */
    }
    return `WebDAV${host ? ` (${host})` : ''}`;
  }
  if (k === 'account') return t('account.title');
  return k === 'dropbox' ? t('books-ui.dropbox') : t('books-ui.googleDriveX', { x: account ? ` · ${account}` : '' });
}

/** WebDAV-Ordner für ein neues Buch: neben dem Ordner des Vorbilds, benannt nach dem Buch. */
function webdavFolderFor(baseUrl, name) {
  if (!baseUrl) return '';
  const folder = baseUrl.replace(/[^/]*\.json$/i, '').replace(/\/*$/, '');
  return `${folder.replace(/[^/]*$/, '')}${encodeURIComponent(name)}/`;
}

/**
 * Liederbuch-Auswahl und -Verwaltung einrichten.
 * @param {object} opts
 * @param {object} opts.book   das geöffnete Liederbuch
 * @param {object} opts.repo   seine Lieder (für „Lieder übernehmen“)
 * @param {Function} opts.toast
 * @param {() => Promise<void>} [opts.beforeSync]    Ungespeichertes sichern (vor „Neues Liederbuch“)
 * @param {() => Promise<void>} [opts.beforeSwitch]  Ungespeichertes sichern (vor dem Wechsel)
 * @param {(b: object) => Promise<boolean>} [opts.leaveAbo]   Abo beenden (ui/abo.js)
 * @param {(o: {quiet: boolean}) => Promise<void>} [opts.refreshAbo]  Abo aktualisieren (ui/abo.js)
 * @param {() => void} [opts.openSubscribe]  „Abo hinzufügen“ (ui/abo.js)
 * @param {{openDialog: Function, leaveBook: Function, renamed: (name: string) => void, stop: Function,
 *          join: (fileId?: string) => void, googleReady: () => boolean, prepare?: () => void,
 *          invites?: () => {fileId: string, name?: string, from?: string, email?: string}[],
 *          declineInvite?: (fileId: string) => void, findInDrive?: () => void}} opts.cloud
 *   Cloud-Teil (sync-ui.js): Dialog beim geöffneten Buch öffnen, gemeinsames Buch verlassen, Umbenennung
 *   abgleichen, Abgleich anhalten, Einladung öffnen, Google eingerichtet?, Abgleich-/Teilen-Teil füllen,
 *   offene Einladungen (Link oder Briefkasten) und ablehnen, Liederbücher in Google Drive suchen
 * @returns {{open: (o?: {create?: boolean, cloud?: boolean}) => void, openNew: (o?: {where?: string, copy?: boolean}) => void,
 *            refresh: () => void, switchTo: (id: string) => Promise<void>}}
 */
export function setupBooks({ book, repo, toast, beforeSync, beforeSwitch, leaveAbo, refreshAbo, openSubscribe, cloud }) {
  const dlg = $('#books-dialog');

  async function switchTo(id) {
    await beforeSwitch?.();
    setActiveBook(id);
    location.reload();
  }

  /** Auswahl oben und Liste im Dialog neu zeichnen (nach Umbenennen, Entfernen, Abo beenden). */
  function refresh() {
    renderSelect();
    if (dlg.open) renderList();
  }

  // ---------- Auswahl in der Kopfleiste ----------

  /** Optionen zu einem Liederbuch (Rechtsklick bzw. lang drücken in der Auswahl). */
  function bookOptions(b) {
    const isActive = b.id === book.id;
    if (b.all) return [{ label: t('books-ui.liederbuecherVerwalten'), action: () => open() }];
    return [
      !isActive && { label: t('toolbar.short.open'), icon: 'open', action: () => switchTo(b.id) },
      !b.abo && { label: t('books-ui.umbenennen'), icon: 'edit', action: () => rename(b) },
      isActive && { label: t('books-ui.abgleichTeilen'), icon: 'cloud', action: () => cloud.openDialog() },
      '-',
      b.own && { label: t('books-ui.entfernen'), icon: 'trash', danger: true, action: () => removeOwnBook(b) },
      b.id === PERSONAL.id && listBooks().length > 1 && { label: t('books-ui.entfernen'), icon: 'trash', danger: true, action: () => removePersonalBook(b) },
      b.shared && isActive && { label: t('books-ui.verlassen'), icon: 'trash', danger: true, action: () => cloud.leaveBook() },
      b.abo && leaveAbo && { label: t('books-ui.aboBeenden'), icon: 'trash', danger: true, action: async () => (await leaveAbo(b)) && refresh() },
      '-',
      { label: t('books-ui.liederbuecherVerwalten'), action: () => open() },
    ];
  }

  /** Liederbuch-Auswahl in der Kopfleiste: eigenes Menü, damit jedes Buch Optionen per Rechtsklick hat. */
  function renderSelect() {
    const btn = $('#book-select');
    btn.querySelector('.book-select-name').textContent = bookLabel(book);
    btn.hidden = false;
    $('#app-name').hidden = true;
    const openAt = () => {
      const r = btn.getBoundingClientRect();
      return { x: r.left, y: r.bottom + 4 };
    };
    btn.onclick = () => {
      showMenu([
        // Gesamtansicht: alle Lieder aller Bücher zusammen ansehen und durchsuchen (ab zwei Büchern)
        hasAllBooks() && {
          label: ALL.name,
          icon: 'search',
          checked: Boolean(book.all),
          hint: t('books-ui.ansehenSuchen'),
          action: () => !book.all && switchTo(ALL.id),
        },
        hasAllBooks() && '-',
        ...listBooks().map((b) => ({
          label: bookLabel(b),
          checked: b.id === book.id,
          action: () => b.id !== book.id && switchTo(b.id),
          context: () => bookOptions(b),
          contextTitle: b.name,
        })),
        '-',
        { label: t('books-ui.neuesLiederbuch'), icon: 'plus', action: () => open({ create: true }) },
        { label: t('books-ui.liederbuecherVerwalten'), action: () => open() },
      ], { ...openAt(), title: t('books.liederbuecher') }).focusFirst();
    };
    // Rechtsklick auf den Namen oben: Optionen zum geöffneten Buch
    btn.oncontextmenu = (e) => {
      e.preventDefault();
      showMenu(bookOptions(book), { ...openAt(), title: book.name }).focusFirst();
    };
  }

  // ---------- Dialog „Liederbücher“ ----------

  /** Angaben zu einem Abo: Adresse (zum Kopieren), Stand, Aktualisieren und Beenden. */
  function aboDetails(b, isActive) {
    const st = prefs.get('aboState')[b.id] || {};
    const url = el('input', { readOnly: true, value: b.abo.url, title: t('books-ui.adresseDesAbos'), className: 'abo-url' });
    url.onfocus = () => url.select();
    const copy = textButton(t('publish.kopieren'), async () => {
      try {
        await navigator.clipboard.writeText(b.abo.url);
        toast(t('books-ui.adresseKopiert'));
      } catch {
        url.select();
      }
    });
    const facts = [
      b.abo.publisher && t('books-ui.vonPublisher', { publisher: b.abo.publisher }),
      t('books-ui.standFmtwhen', { fmtWhen: fmtWhen(st.publishedAt) }),
      st.count != null && `${t('list.count.songs', { count: st.count })}`,
      b.abo.user && t('books-ui.angemeldetAlsUser', { user: b.abo.user }),
    ];
    const info = textSpan('hint', facts.filter(Boolean).join(' · '));
    if (st.error) info.append(el('span', { className: 'warn', textContent: ` · ⚠ ${st.error}` }));
    const actions = el('div', { className: 'abo-detail-actions' });
    if (isActive && refreshAbo) {
      actions.append(textButton(t('abo.bar.refresh.title'), async () => {
        await refreshAbo({ quiet: false });
        renderList();
      }));
    }
    if (leaveAbo) actions.append(textButton(t('books-ui.aboBeenden2'), async () => (await leaveAbo(b)) && refresh(), 'danger'));
    return el('div', { className: 'abo-details' }, el('div', { className: 'abo-url-row' }, url, copy), info, actions);
  }

  /** Zeile der Liste: Name mit Speicherort darunter, Statuspunkt (geöffnetes Buch), Öffnen und ⋯. */
  function bookRow(b) {
    const isActive = b.id === book.id;
    const row = el('li', {}, textSpan('book-name', b.name, whereOf(b)));
    if (isActive) {
      row.classList.add('active');
      // Stand des Abgleichs wie am Cloud-Knopf oben (sync-ui.js setzt data-state)
      const state = $('#btn-cloud')?.dataset.state || 'off';
      row.prepend(el('span', { className: 'book-dot', title: $('#btn-cloud')?.title || '' }));
      row.dataset.state = state;
      row.append(textSpan('hint', t('books-ui.geoeffnet')));
    } else {
      row.append(textButton(t('toolbar.short.open'), () => switchTo(b.id)));
    }
    const more = el('button', { type: 'button', className: 'icon-btn book-more', title: t('books-ui.weitereAktionenFuerName', { name: b.name }) });
    more.setAttribute('aria-label', more.title);
    more.innerHTML = '<svg class="icon"><use href="#i-more"/></svg>';
    more.onclick = (e) => {
      e.preventDefault();
      const r = more.getBoundingClientRect();
      showMenu(bookOptions(b).filter((o) => !(o && o.label === t('books-ui.liederbuecherVerwalten'))), { x: r.left, y: r.bottom + 4, title: b.name }).focusFirst();
    };
    row.append(more);
    if (b.abo) row.append(aboDetails(b, isActive));
    return row;
  }

  /** Offene Einladungen (Link oder Briefkasten) oben in der Liste, je mit Öffnen und Ablehnen. */
  function renderInvites() {
    const list = cloud.invites?.() || [];
    $('#drive-invites').hidden = !list.length;
    $('#drive-invites').replaceChildren(...list.map((inv) => {
      const title = inv.name ? t('books-ui.einladungZumLiederbuchName', { name: inv.name, x: inv.from ? t('books-ui.vonFrom', { from: inv.from }) : '' }) : t('books-ui.einladungZuEinemGemeinsamen');
      const hint = t('books-ui.mitDemGoogleKonto', { x: inv.email ? ` (${inv.email})` : '' });
      const li = el('li', { className: 'drive-invite' }, el('strong', { textContent: title }), el('p', { className: 'hint', textContent: hint }));
      const actions = el('div', { className: 'row-end' });
      actions.append(textButton(t('books-ui.ablehnen'), () => cloud.declineInvite(inv.fileId)));
      const ok = textButton(t('toolbar.short.open'), () => cloud.join(inv.fileId));
      ok.classList.add('primary');
      actions.append(ok);
      li.append(actions);
      return li;
    }));
  }

  function renderList() {
    renderInvites();
    $('#book-list').replaceChildren(...listBooks().map(bookRow));
    $('#book-new-from').textContent = book.name;
    $('#sync-dlg-book').textContent = book.name;
  }

  async function rename(b) {
    const name = (await askText(t('books-ui.liederbuchUmbenennen'), b.name, { ok: t('books-ui.umbenennen2') }))?.trim();
    if (!name || name === b.name) return;
    if (listBooks().some((x) => x.id !== b.id && x.name.toLowerCase() === name.toLowerCase())) {
      toast(t('books-ui.einLiederbuchMitDiesem'));
      return;
    }
    renameBook(b.id, name);
    // Name gleicht mit ab: das geöffnete Buch sofort, andere beim nächsten Öffnen
    if (b.id === book.id) {
      book.name = name;
      cloud.renamed(name);
    } else rememberRename(b, name);
    refresh();
    toast(connectedVia(b) ? t('books-ui.umbenanntInNameGilt', { name }) : t('books-ui.umbenanntInName', { name }));
  }

  /** Eigenes Liederbuch von diesem Gerät entfernen (die Datei in der Cloud bleibt). */
  async function removeOwnBook(b) {
    const cloudy = connectedVia(b);
    const ok = await askConfirm(cloudy ? t('books-ui.nameVonDiesemGeraet', { name: b.name }) : t('books-ui.nameLoeschen', { name: b.name }), {
      text: cloudy ? t('books-ui.dieLiederHierWerden')
        : t('books-ui.esIstMitKeiner'),
      ok: cloudy ? t('books-ui.entfernen2') : t('common.delete'),
      danger: true,
    });
    if (!ok) return;
    if (b.id === book.id) cloud.stop();
    removeBook(b.id);
    deleteBookData(b.dbName);
    if (b.id === book.id) return switchTo(homeBook().id);
    refresh();
    toast(t('books-ui.nameEntfernt', { name: b.name }));
  }

  /**
   * Das erste Liederbuch („Mein Liederbuch“) entfernen – nur, wenn es weitere gibt. Über
   * „Hinzufügen … → … wieder anlegen“ kommt es (leer) zurück; was in der Cloud liegt, bleibt.
   */
  async function removePersonalBook(b) {
    const cloudy = connectedVia(b);
    const ok = await askConfirm(t('books-ui.nameEntfernen', { name: b.name }), {
      text: t('books-ui.xMitHinzufuegenLaesst', { x: cloudy ? t('books-ui.dieLiederAufDiesem')
        : t('books-ui.esIstMitKeiner') }),
      ok: t('books-ui.entfernen2'),
      danger: true,
    });
    if (!ok) return;
    if (b.id === book.id) cloud.stop();
    if (!removePersonal()) return;
    deleteBookData(b.dbName);
    if (b.id === book.id) return switchTo(homeBook().id);
    refresh();
    toast(t('books-ui.nameEntfernt', { name: b.name }));
  }

  /**
   * Dialog „Liederbücher“ öffnen. create: gleich das Formular „Neues Liederbuch“;
   * cloud: zum geöffneten Buch (Abgleich und Teilen) springen.
   */
  function open({ create = false, cloud: toCloud = false } = {}) {
    cloud.prepare?.();
    renderList();
    $('#drive-found').hidden = true;
    // Formular „Neues Liederbuch“ nur über „Hinzufügen … → Neues Liederbuch“
    $('#book-new').hidden = !create;
    $('#book-new').open = create;
    if (!dlg.open) dlg.showModal();
    if (toCloud) $('#book-detail-head').scrollIntoView({ block: 'start' });
    if (create) {
      $('#book-new-name').focus();
      $('#book-new').scrollIntoView({ block: 'center' });
    }
  }

  // ---------- Neues Liederbuch ----------

  $('#book-new-ok').onclick = async () => {
    const name = $('#book-new-name').value.trim();
    if (!name) {
      $('#book-new-name').focus();
      return;
    }
    if (listBooks().some((b) => b.name.toLowerCase() === name.toLowerCase())) {
      toast(t('books-ui.einLiederbuchMitDiesem'));
      return;
    }
    try {
      await beforeSync?.();
      const created = addBook({ name });
      const where = $('#book-new-kind').value;
      if (where !== 'local') localStorage.setItem(bookKey(created, 'sync.kind'), where);
      if (where === 'webdav') {
        // Zugangsdaten vom geöffneten Buch übernehmen, sonst vom persönlichen
        const w = webdavOf(book).url ? webdavOf(book) : webdavOf({ id: 'personal' });
        const url = webdavFolderFor(webdavOf(book).url || localStorage.getItem('webdav.url') || '', name);
        if (url) {
          localStorage.setItem(bookKey(created, 'webdav.url'), url);
          if (w.user) localStorage.setItem(bookKey(created, 'webdav.user'), w.user);
          if (w.password) localStorage.setItem(bookKey(created, 'webdav.pass'), w.password);
        }
      }
      if ($('#book-new-copy').checked) {
        const songs = (await repo.allRecords()).filter((r) => !r.deletedAt);
        await new SongRepository(await openIdbStore(created.dbName)).applyRemote(songs);
      }
      toast(where === 'local' ? t('books-ui.nameAngelegt', { name }) : t('books-ui.nameAngelegtJetztUnter', { name }));
      if (where !== 'local') localStorage.setItem('openSyncDialog', '1');
      await switchTo(created.id);
    } catch (err) {
      toast(t('books-ui.anlegenFehlgeschlagenMessage', { message: err.message }));
    }
  };

  /** „Neues Liederbuch“ mit Speicherort und „Lieder übernehmen“ vorausgefüllt. */
  function openNew({ where = 'local', copy = false } = {}) {
    open({ create: true });
    $('#book-new-kind').value = where;
    $('#book-new-kind').dispatchEvent(new Event('change'));
    $('#book-new-copy').checked = copy;
  }

  // ---------- Hinzufügen: neu, Einladung, Abo, aus Google Drive ----------

  $('#book-add').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    showMenu([
      { label: t('books-ui.neuesLiederbuch'), icon: 'plus', action: () => open({ create: true }) },
      isPersonalHidden() && {
        label: t('books-ui.nameWiederAnlegen', { name: PERSONAL.name }), icon: 'plus',
        action: () => {
          restorePersonal();
          refresh();
          toast(t('books-ui.nameIstWiederDa', { name: PERSONAL.name }));
        },
      },
      cloud.googleReady() && { label: t('books-ui.geteiltesLiederbuchOeffnen'), icon: 'open', action: () => cloud.join() },
      { label: t('books-ui.aboHinzufuegen'), icon: 'paste', action: () => openSubscribe?.() },
      cloud.googleReady() && { label: t('books-ui.ausMeinemGoogleDrive'), icon: 'cloud', expert: true, action: () => cloud.findInDrive() },
    ], { x: r.left, y: r.bottom + 4, title: t('books-ui.hinzufuegen') }).focusFirst();
  };
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());

  renderSelect();
  return { open, openNew, refresh, switchTo };
}
