// Cloud: Knopf in der Kopfleiste, Dialog (verbinden, Mitglieder, einladen), Abgleich des geöffneten
// Liederbuchs und die Leiste „nur lesen“. Die Liederbücher selbst (Auswahl oben, Verwaltung, Neues
// Liederbuch) stehen in books-ui.js; setupSync richtet beides ein.
//
// Google Drive: Anmeldung mit google-auth.js (Fenster, auf iPhone/iPad per Weiterleitung), Speichern mit
// google-drive.js. Einladung per E-Mail mit Link <App>#drive=<Datei-ID>: Wer ihn öffnet, meldet sich
// an, bestätigt die Datei in der Google-Dateiauswahl und hat das Liederbuch – mit Leserechten nur
// zum Lesen (Google verweigert dann das Schreiben, die App sperrt das Bearbeiten).
//
// Mehrere Liederbücher (ab 2.2): Jedes hat seinen eigenen Speicherort und sein eigenes Konto. Alle
// Einstellungen und Anmeldungen des geöffneten Buchs liegen unter bookKey(book, …); abgeglichen
// wird nur das geöffnete Liederbuch.

import { shareUrl } from './core/share-url.js';
import { lang, t } from './i18n/index.js';
import { SyncEngine, ReadOnlyError, SYNC_FORMAT } from './sync/sync-engine.js';
import { GoogleAuth, googleRedirectUri, prefersRedirect } from './sync/google-auth.js';
import { GoogleDriveProvider, driveLocationUrl } from './sync/google-drive.js';
import { WebDavProvider, webdavUrlProblem } from './sync/webdav.js';
import { DropboxProvider, dropboxRedirectUri } from './sync/dropbox.js';
import { AccountProvider, accountBookKey } from './sync/account-provider.js';
import { setupAccount } from './account-ui.js';
import { GOOGLE_CLIENT_ID, GOOGLE_API_KEY, GOOGLE_APP_ID, DROPBOX_APP_KEY, GOOGLE_REDIRECT_URIS } from './sync/config.js';
import {
  listBooks, addSharedBook, removeBook, driveBookName, bookKey, unknownDriveBooks, adoptDriveBook, adoptAccountBook, homeBook, myBook,
} from './books.js';
import { setupBooks } from './books-ui.js';
import { $, askConfirm, askText, el, textButton, textSpan } from './ui/dom.js';
import { aboLink } from './formats/abo.js';
import { BookNameStore, driveFileName, slimName } from './sync/book-name.js';
import { connectedVia, syncKindOf, webdavOf } from './sync/book-settings.js';
import { clearInvite, fetchInvites, normalizeEmail, postInvite } from './sync/invite-box.js';
import { prefs } from './prefs.js';
import { deleteBookData } from './storage/stores.js';

const TITLES = Object.fromEntries(['off', 'idle', 'syncing', 'offline', 'auth', 'error'].map((s) => [s, t(`sync.state.${s}`)]));

const fmtTime = (d) => d?.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
/**
 * Cloud-Dialog und Abgleich einrichten (Google Drive, eigenes Konto, Dropbox oder WebDAV, gemeinsame Liederbücher).
 * @param {{repo, book, versions?: object, onConflict?: (ids: string[]) => void, beforeSync: () => Promise<void>, beforeConnect?: () => Promise<void>,
 *          beforeSwitch: () => Promise<void>, toast: Function,
 *          leaveAbo?: (entry: object) => Promise<boolean>, refreshAbo?: (o: {quiet: boolean}) => Promise<void>,
 *          openSubscribe?: () => void}} opts
 *   leaveAbo/refreshAbo/openSubscribe: Abo beenden, aktualisieren, hinzufügen (aus ui/abo.js)
 */
export function setupSync({ repo, extra = [], versions = null, onConflict, book, beforeSync, beforeConnect, beforeSwitch, toast, leaveAbo, refreshAbo, openSubscribe }) {
  // Ein Dialog „Liederbücher“: oben die Liste (books-ui.js), darunter Abgleich und Teilen des geöffneten Buchs
  const dlg = $('#books-dialog');
  const booksDlg = dlg;
  const btn = $('#btn-cloud');
  $('#sync-origin').textContent = location.origin;
  $('#sync-redirect').textContent = googleRedirectUri();
  $('#webdav-origin').textContent = location.origin;
  $('#dropbox-redirect').textContent = dropboxRedirectUri();

  const cfg = (key, fallback) => localStorage.getItem(key) || fallback;
  // Google: fest in config.js eingetragen (Normalfall) – nur ohne diese Werte pro Gerät eintragbar
  const googleBuiltIn = Boolean(GOOGLE_CLIENT_ID);
  const clientId = () => GOOGLE_CLIENT_ID || cfg('gdrive.clientId', '');
  const apiKey = () => (googleBuiltIn ? GOOGLE_API_KEY : cfg('gdrive.apiKey', GOOGLE_API_KEY));
  const appId = () => (googleBuiltIn ? GOOGLE_APP_ID : cfg('gdrive.appId', GOOGLE_APP_ID));
  const appKey = () => cfg('dropbox.appKey', DROPBOX_APP_KEY);
  // Einstellung des geöffneten Liederbuchs (eigene Schlüssel je Buch, siehe bookKey)
  const K = (base) => bookKey(book, base);
  // Speicherort und Zugangsdaten des geöffneten Buchs (sync/book-settings.js)
  const kind = () => syncKindOf(book);
  const connectedFlag = () => connectedVia(book) === kind();
  const webdav = () => webdavOf(book);
  const account = setupAccount({
    toast,
    onChange: () => engine?.sync(),
    onSignOut: () => {
      if (kind() === 'account') engine?.stop();
    },
    reload: async () => {
      await beforeSwitch?.(); // Ungespeichertes sichern
      location.reload();
    },
  });
  const configured = () => ({ webdav: Boolean(webdav().url), dropbox: Boolean(appKey()), account: account.signedIn })[kind()] ?? Boolean(clientId());

  let provider = null;
  let engine = null;
  let auth = null; // Google-Anmeldung
  const nameStore = new BookNameStore(book); // Name des geöffneten Buchs als Abgleich-Datensatz
  let info = null; // Name/Rechte der Drive-Datei des aktiven Liederbuchs

  const googleAuth = () => new GoogleAuth({ clientId: clientId(), tokenKey: K('gdrive.token'), accountKey: K('gdrive.account') });
  // Einladung öffnen: eigene Anmeldung mit Kontoauswahl (die Einladung kann an ein anderes Konto gehen)
  const joinAuth = () => new GoogleAuth({ clientId: clientId(), tokenKey: 'gdrive.token:join', accountKey: 'gdrive.account:join' });
  const driveFor = (b, a = auth) => new GoogleDriveProvider({
    auth: a, apiKey: apiKey(), appId: appId(), book: b,
    ...(b === book && book.own ? { fileName: book.file, fileIdKey: K('gdrive.fileId'), fixedIdKey: K('gdrive.fixedFileId') } : {}),
  });

  function build() {
    engine?.stop();
    const k = kind();
    auth = googleAuth();
    provider = k === 'webdav'
      ? new WebDavProvider(webdav())
      : k === 'dropbox'
        ? new DropboxProvider({ appKey: appKey(), tokenKey: K('dropbox.token'), ...(book.own ? { path: book.file } : {}) })
        : k === 'account'
          ? new AccountProvider({ open: account.open, bookKey: accountBookKey(book) })
          : driveFor(book);
    // Der Name des Buchs gleicht mit ab (book-name.js) – Umbenennen gilt auf allen Geräten
    const collections = [...extra, { key: 'book', repo: nameStore, slim: slimName }];
    engine = new SyncEngine(repo, provider, { beforeSync, extra: collections, readOnly: Boolean(book.readOnly), versions });
    engine.addEventListener('status', render);
    engine.addEventListener('conflict', (e) => onConflict?.(e.detail));
    engine.addEventListener('status', () => {
      if (engine.state === 'error' && engine.error instanceof ReadOnlyError) markRole('reader');
      if (engine.state === 'idle' && book.shared && !roleChecked) checkRole();
      if (engine.state === 'idle' && !lookedForBooks) offerDriveBooks();
      if (engine.state === 'idle' && kind() === 'account') offerAccountBooks();
      // Google Drive: Datei heißt wie das Buch („Liederbuch – DPSG Liederbuch.json“)
      if (engine.state === 'idle' && provider.ensureName) {
        provider.ensureName(driveFileName(book, book.name)).catch((err) => console.warn('Drive-Datei umbenennen:', err));
      }
    });
  }

  // Ein anderes Gerät hat das Buch umbenannt: Namen überall nachziehen
  nameStore.addEventListener('remote-name', (e) => {
    books.refresh();
    render();
    toast(t('sync-ui.liederbuchHeisstJetztDetail', { detail: e.detail }));
  });

  // ---------- Weitere eigene Liederbücher in Drive (z. B. am Laptop angelegt) ----------

  let lookedForBooks = false;
  const OFFERED = 'gdrive.offeredBooks'; // schon angebotene Datei-IDs (nicht bei jedem Start nachfragen)

  /**
   * Nach dem Abgleich: Gibt es im selben Google-Konto Liederbücher, die dieses Gerät nicht kennt?
   * Dann anbieten, sie hinzuzufügen. force: auch schon einmal angebotene (beim Verbinden).
   */
  async function offerDriveBooks({ force = false } = {}) {
    lookedForBooks = true;
    if (kind() !== 'gdrive' || !auth?.signedIn) return;
    let found;
    try {
      found = await unknownInDrive();
    } catch (err) {
      console.warn('Liederbücher in Drive suchen:', err);
      return;
    }
    const offered = new Set(JSON.parse(localStorage.getItem(OFFERED) || '[]'));
    const fresh = force ? found : found.filter((f) => !offered.has(f.fileId));
    if (!fresh.length) return;
    const names = fresh.map((f) => `„${driveBookName(f.name)}“`).join(', ');
    toast(fresh.length === 1 ? t('sync-ui.inDeinemGoogleDrive', { names })
      : t('sync-ui.inDeinemGoogleDrive2', { length: fresh.length, names }), {
      action: t('books-ui.hinzufuegen'),
      ms: 12000,
      onAction: () => adoptAll(fresh),
    });
    // erst nach einer Weile als angeboten merken (eine andere Meldung kann diese verdrängen)
    setTimeout(() => localStorage.setItem(OFFERED, JSON.stringify([...offered, ...fresh.map((f) => f.fileId)])), 12000);
  }

  let accountBooksOffered = false; // einmal je Start

  /** Nach dem Abgleich: Liederbücher im eigenen Konto anbieten, die dieses Gerät noch nicht hat (je Buch einmal). */
  async function offerAccountBooks() {
    if (accountBooksOffered) return;
    accountBooksOffered = true;
    await new Promise((r) => setTimeout(r, 4000)); // nach der Meldung „verbunden“
    if (!account.signedIn) return;
    try {
      const here = new Set(listBooks().filter((b) => connectedVia(b) === 'account').map(accountBookKey));
      const offered = prefs.get('accountOffered');
      const fresh = (await provider.listBooks()).filter((b) => !here.has(b.key) && !offered.includes(b.key))
        .map((b) => ({ ...b, name: b.name || (b.key === 'personal' ? t('books.personalName') : driveBookName(b.key)) }));
      if (!fresh.length) return;
      const names = fresh.map((b) => `„${b.name}“`).join(', ');
      toast(t('account.moreBooks', { names }), {
        action: t('books-ui.hinzufuegen'),
        ms: 12000,
        onAction: () => {
          fresh.forEach((b) => adoptAccountBook(b));
          books.refresh();
          toast(t('sync-ui.namesHinzugefuegtObenIn', { names }), { ms: 6000 });
        },
      });
      // erst nach einer Weile als angeboten merken (eine andere Meldung kann diese verdrängen)
      setTimeout(() => prefs.set('accountOffered', [...offered, ...fresh.map((b) => b.key)]), 12000);
    } catch (err) {
      console.warn('Liederbücher im Konto suchen:', err);
    }
  }

  /** Eigene Liederbuch-Dateien im Google-Konto des geöffneten Buchs, die dieses Gerät nicht kennt. */
  async function unknownInDrive() {
    return unknownDriveBooks(await provider.listOwnBooks());
  }

  /** Gefundene Drive-Liederbücher eintragen (mit der Anmeldung des geöffneten Buchs). */
  function adoptAll(files) {
    const tokenKey = K('gdrive.token');
    const from = { token: localStorage.getItem(tokenKey), account: localStorage.getItem(K('gdrive.account')), global: tokenKey === 'gdrive.token' };
    files.forEach((f) => adoptDriveBook(f, from));
    books.refresh();
    const names = files.map((f) => `„${driveBookName(f.name)}“`).join(', ');
    toast(t('sync-ui.namesHinzugefuegtObenIn', { names }), { ms: 6000 });
  }

  /**
   * „Hinzufügen → Aus meinem Google Drive“: eigene Liederbücher im Google-Konto des geöffneten Buchs,
   * die dieses Gerät noch nicht kennt – einzeln zum Hinzufügen aufgelistet.
   */
  async function findInDrive() {
    const box = $('#drive-found');
    const show = (text, files = []) => {
      $('#drive-found-text').textContent = text;
      $('#drive-found-list').replaceChildren(...files.map((f) => {
        const li = el('li', {}, textSpan('book-name', driveBookName(f.name), f.shared ? t('sync-ui.gemeinsamesLiederbuch') : t('sync-ui.eigenesLiederbuch')));
        li.append(textButton(t('books-ui.hinzufuegen'), () => {
          adoptAll([f]);
          li.remove();
          if (!$('#drive-found-list').children.length) box.hidden = true;
        }));
        return li;
      }));
      box.hidden = false;
    };
    if (kind() !== 'gdrive' || !connectedFlag()) {
      return show(t('sync-ui.gesuchtWirdImGoogle'));
    }
    if (!auth.signedIn && !(await connect({ silent: true }))) return;
    show(t('sync-ui.sucheInGoogleDrive'));
    try {
      const found = await unknownInDrive();
      show(found.length ? t('sync-ui.gefundenInGoogleDrive', { x: auth.account ? ` (${auth.account})` : '' })
        : t('sync-ui.keineWeiterenLiederbuecherIn', { x: auth.account ? ` (${auth.account})` : '' }), found);
    } catch (err) {
      show(t('sync-ui.sucheInGoogleDrive2', { message: err.message }));
    }
  }

  /**
   * „Selbst in Google Drive suchen“: Google-Dateiauswahl (eigene Ablage, Freigaben, geteilte Ablagen).
   * Erst die Auswahl gibt der App Zugriff auf die Datei (drive.file). Eigene Datei -> eigenes Liederbuch,
   * fremde -> gemeinsames; keine Liederbuch-Datei -> Hinweis.
   */
  async function pickFromDrive() {
    if (kind() !== 'gdrive' || !connectedFlag()) return toast(t('sync-ui.zuerstDasLiederbuchMit'));
    if (!auth.signedIn && !(await connect({ silent: true }))) return;
    // Modale Dialoge lägen über der Google-Auswahl: vorher schließen, bei Abbruch wieder öffnen
    const reopen = [dlg, booksDlg].find((d) => d.open);
    reopen?.close();
    try {
      const file = await provider.pickShared({ mine: true });
      if (!file) {
        if (reopen) reopenDialog(reopen);
        return;
      }
      const picked = driveFor({ shared: true, fileId: file.id });
      const [meta, content] = await Promise.all([picked.info(), picked.read(null)]);
      if (content?.data?.format !== SYNC_FORMAT) {
        if (reopen) reopenDialog(reopen);
        return toast(t('sync-ui.nameIstKeineLiederbuch', { name: file.name }), { ms: 9000 });
      }
      if (listBooks().some((b) => b.fileId === file.id) || !unknownDriveBooks([{ fileId: file.id, name: file.name }]).length) {
        if (reopen) reopenDialog(reopen);
        return toast(t('sync-ui.drivebooknameIstSchonIn', { driveBookName: driveBookName(file.name) }));
      }
      const own = meta?.ownedByMe && !meta?.driveId;
      adoptAll([{ fileId: file.id, name: file.name, shared: !own, readOnly: !own && !meta?.capabilities?.canEdit }]);
      if (reopen) reopenDialog(reopen);
    } catch (err) {
      if (reopen && !reopen.open) reopenDialog(reopen);
      if (/API-Schlüssel|Projektnummer/.test(err.message)) $('#sync-setup').open = true;
      toast(t('sync-ui.ausGoogleDriveOeffnen', { message: err.message }));
    }
  }
  $('#drive-pick').onclick = pickFromDrive;

  // ---------- Rechte eines geteilten Liederbuchs ----------

  let roleChecked = false;

  /** Rechte haben sich geändert (z. B. vom Editor auf „nur lesen“ gesetzt): merken und neu laden. */
  function markRole(role) {
    const ro = role === 'reader';
    if (!book.shared || ro === Boolean(book.readOnly)) return;
    addSharedBook({ fileId: book.fileId, name: book.name, readOnly: ro });
    toast(ro ? t('sync-ui.nameDuHastHier', { name: book.name })
      : t('sync-ui.nameDuDarfstJetzt', { name: book.name }), { ms: 6000 });
    setTimeout(() => location.reload(), 1500);
  }

  async function checkRole() {
    roleChecked = true;
    try {
      const role = await provider.role();
      if (role) markRole(role);
    } catch (err) {
      console.warn(err);
    }
  }

  // ---------- Status ----------

  let disconnected = ''; // Speicherort, der eben getrennt wurde (bis zum Neuladen „Wieder verbinden“ anbieten)

  function render() {
    const state = engine?.state || 'off';
    const dav = kind() === 'webdav';
    const dbx = kind() === 'dropbox';
    const acc = kind() === 'account';
    const gd = !dav && !dbx && !acc;
    const googleAccount = gd ? auth?.account : '';
    const where = acc ? `${t('account.title')}${account.label ? ` · ${account.label}` : ''}` : dav ? `WebDAV (${provider.host})` : dbx ? t('books-ui.dropbox') : t('books-ui.googleDriveX', { x: googleAccount ? ` · ${googleAccount}` : '' });
    let text = '';
    if (state === 'idle') text = t('sync-ui.whereZuletztAbgeglichenFmttime', { where, fmtTime: fmtTime(engine.lastSync) });
    else if (state === 'syncing') text = where;
    else if (state === 'offline') text = t('sync-ui.aenderungenWerdenAbgeglichenSoba');
    else if (state === 'auth') {
      text = dav
        ? t('sync-ui.xZugangsdatenPruefenUnd', { x: engine.error?.message || t('sync-ui.anmeldungFehlgeschlagen') })
        : t('sync-ui.dieXAnmeldungX2', { x: dbx ? t('books-ui.dropbox') : t('sync-ui.google'), x2: googleAccount ? ` (${googleAccount})` : '' });
    } else if (state === 'error') text = engine.error?.message || '';
    else if (book.abo) text = t('sync-ui.abonniertesLiederbuchWirdUeber');
    else if (book.all) text = t('sync-ui.alleLiederbuecherZusammenAbgegli');
    else if (book.readOnly) text = t('sync-ui.gemeinsamesLiederbuchNurLesen');
    else if (book.shared) text = t('sync-ui.diesesGemeinsameLiederbuchBrauch');
    else if (acc) text = account.signedIn ? t('account.connectBook') : t('account.intro');
    else if (dav) text = t('sync-ui.adresseUndZugangsdatenEintragen');
    else if (dbx) text = appKey() ? t('sync-ui.mitDropboxVerbindenUm') : t('sync-ui.zuerstDieDropboxEinrichtung');
    else text = clientId() ? t('sync-ui.mitGoogleAnmeldenUm') : t('sync-ui.zuerstDieGoogleEinrichtung');
    if (state === 'idle' && book.readOnly) text += t('books-ui.nurLesen');

    btn.dataset.state = state;
    btn.title = t('header.cloud.state', { state: TITLES[state] }) + (text ? ' – ' + text : '');
    $('#cloud-label').textContent = state === 'off' ? t('header.cloud') : state === 'auth' ? t('header.cloud.login') : TITLES[state];
    $('#sync-status').dataset.state = state;
    $('#sync-status-title').textContent = book.abo ? t('sync-ui.aboWirdNichtAbgeglichen') : TITLES[state]; // Buchname steht im Titel
    $('#sync-dlg-book').textContent = book.name;
    $('#sync-status-text').textContent = text;

    const connected = state !== 'off';
    const usable = connected && state !== 'auth';
    $('#sync-disconnect').hidden = !connected;
    // an derselben Stelle wie „Trennen“ – der Knopf oben ist am Handy oft aus dem Bild gescrollt
    $('#sync-reconnect').hidden = connected || !(acc ? account.signedIn : disconnected === kind());
    $('#sync-now').hidden = !usable;
    $('#sync-connect').hidden = usable || (acc && !account.signedIn); // dann steht der Knopf unter den Feldern
    $('#sync-connect').textContent = state === 'auth' ? t('sync-ui.neuAnmelden') : gd ? t('sync-ui.mitGoogleAnmelden') : acc ? account.action : t('books.verbinden');
    // Abo: wird nie mit der Cloud abgeglichen – keine Einstellungen zum Abgleich zeigen
    $('#sync-config').hidden = Boolean(book.abo);
    $('#sync-card').classList.toggle('muted', Boolean(book.abo));
    for (const id of ['#sync-client-id', '#sync-api-key', '#sync-app-id']) $(id).disabled = usable;
    for (const id of ['#webdav-url', '#webdav-user', '#webdav-pass']) $(id).disabled = usable;
    $('#dropbox-app-key').disabled = usable;
    // alte Adresse wieder loswerden (nur, solange nicht verbunden)
    $('#webdav-forget').hidden = connected || !webdav().url;

    // Speicherort: nicht für geteilte Liederbücher (immer Drive) und nur, solange nicht verbunden
    $('#sync-provider-row').hidden = book.shared;
    for (const b of $('#sync-provider').querySelectorAll('button')) {
      b.setAttribute('aria-checked', String(b.dataset.value === kind()));
      b.disabled = connected && b.dataset.value !== kind();
    }
    $('#webdav-setup').hidden = !dav;
    $('#sync-setup').hidden = !gd || googleBuiltIn;
    $('#dropbox-setup').hidden = !dbx;
    $('#account-setup').hidden = !acc;
    account.render();
    $('#sync-foot-hint').textContent = `${dav ? t('sync-ui.dieAppLegtLieder')
      : dbx ? t('sync-ui.dieAppSiehtIn')
        : acc ? t('account.foot')
        : t('sync-ui.dieAppSiehtIn2')} `
      + t('sync-ui.abgeglichenWerdenLiederSetlisten')
      + t('sync-ui.gespeichertWirdImmerZuerst');
  }

  /**
   * Mitglieder des gemeinsamen Buchs (Google Drive). Wer bearbeiten darf, lädt ein und ändert Rechte;
   * alle anderen sehen die Liste nur. Bei Eingeladenen, die noch nicht geöffnet haben, steht „Einladung offen“
   * (die Einladung liegt noch im Briefkasten).
   */
  async function renderMembers() {
    const box = $('#members');
    box.hidden = true;
    updateShareStart();
    if (kind() !== 'gdrive' || !provider.signedIn || engine.state === 'off') return;
    try {
      info = await provider.info();
      if (!info) return;
      const canShare = Boolean(info.capabilities?.canShare);
      const canEdit = Boolean(info.capabilities?.canEdit);
      const members = await provider.members().catch(() => null);
      $('#members-readonly').hidden = canShare;
      // Darf bearbeiten, aber nicht teilen: Einstellung des Ordners bzw. der Ablage, nicht der App
      $('#members-readonly').textContent = canEdit
        ? t('sync-ui.einladenIstHierNur')
        : t('books.einladenUndRechteAendern');
      $('#invite-box').hidden = !canShare;
      // Oben die direkt Eingeladenen; wer über den Ordner bzw. die geteilte Ablage Zugriff hat, steht
      // zusammengefasst darunter (in einer Stammes-Ablage können das viele sein)
      const via = info.driveId ? t('sync-ui.ueberDieGeteilteAblage') : t('sync-ui.ueberDenOrdner');
      const direct = (members || []).filter((m) => !m.inherited);
      const inherited = (members || []).filter((m) => m.inherited);
      const reads = (m) => m.role === 'reader' || m.role === 'commenter';
      const folder = $('#members-folder');
      folder.hidden = !inherited.length;
      $('#members-folder-sum').textContent = `${inherited.length} ${inherited.length === 1 ? t('sync-ui.person') : t('sync-ui.personen')} ${via}`;
      $('#members-folder-list').replaceChildren(...inherited.map((m) => el('li', {},
        textSpan('member-name', m.displayName || m.emailAddress, `${m.emailAddress || ''} · ${reads(m) ? 'liest' : 'bearbeitet'}`))));
      $('#members-folder-text').textContent = t('sync-ui.werViaZugriffHat', { via, x: info.driveId ? 'Ablage-Ordner' : t('sync-ui.ordner') });
      // Ordner, in dem die Datei liegt – oder, wenn Google ihn nicht nennt, die Drive-Suche nach der Datei
      // (nie die Vorschau der Datei: dort lässt sie sich nicht gut verschieben)
      const where = driveLocationUrl(info);
      $('#members-folder-open').onclick = () => window.open(where, '_blank', 'noopener');
      // Tipp für Gruppen: nur für den Besitzer, solange das Buch noch nicht in einem geteilten Ordner liegt
      const movable = canShare && info.ownedByMe && !info.driveId && !inherited.length;
      $('#members-group-tip').hidden = !movable;
      $('#members-drive').onclick = () => {
        window.open(where, '_blank', 'noopener');
        toast(movable
          ? t('sync-ui.inGoogleDriveName', { name: info.name })
          : t('sync-ui.inGoogleDriveHeisst', { name: info.name }), { ms: 9000 });
      };
      $('#member-list').hidden = !direct.length;
      $('#member-list').replaceChildren(...direct.map((m) => {
        const owner = m.role === 'owner';
        const row = el('li', {}, textSpan('member-name', m.displayName || m.emailAddress, owner ? t('sync-ui.besitzer') : m.emailAddress));
        row.dataset.email = m.emailAddress || '';
        if (!owner && canShare) {
          const role = document.createElement('select');
          role.title = t('books.rechte');
          role.append(new Option('liest', 'reader'), new Option('bearbeitet', 'writer'));
          role.value = m.role === 'reader' || m.role === 'commenter' ? 'reader' : 'writer';
          role.onchange = async () => {
            try {
              await provider.setMemberRole(m.id, role.value);
              toast(role.value === 'reader' ? t('sync-ui.darfJetztNurNoch') : t('sync-ui.darfJetztBearbeiten'));
            } catch (err) {
              toast(err.message);
            }
            renderMembers();
          };
          row.append(role);
          row.append(textButton(t('books-ui.entfernen2'), async () => {
            const who = m.displayName || m.emailAddress;
            if (!(await askConfirm(t('sync-ui.whoEntfernen', { who }), { text: t('sync-ui.whoHatDanachKeinen', { who, name: book.name }), ok: t('books-ui.entfernen2'), danger: true }))) return;
            try {
              await provider.removeMember(m.id);
              // noch nicht angenommene Einladung aus dem Briefkasten nehmen
              if (m.emailAddress) clearInvite(m.emailAddress, provider.fileId).catch(() => {});
              toast(t('sync-ui.mitgliedEntfernt'));
            } catch (err) {
              toast(err.message);
            }
            renderMembers();
          }, 'danger'));
        }
        return row;
      }));
      box.hidden = !members && !canShare;
      updateShareStart();
      if (canShare && members) markOpenInvites(members);
    } catch (err) {
      console.warn(err);
    }
  }

  /** Eingeladene, deren Einladung noch im Briefkasten liegt: „Einladung offen“ an die Zeile. */
  async function markOpenInvites(members) {
    // nur direkt Eingeladene – wer über den Ordner Zugriff hat, wurde nicht von hier eingeladen
    const emails = members.filter((m) => m.role !== 'owner' && !m.inherited && m.emailAddress).map((m) => m.emailAddress);
    if (!emails.length) return;
    const open = await fetchInvites(emails, { lingerMs: 1500 }).catch(() => []);
    const pending = new Set(open.filter((i) => i.fileId === provider.fileId).map((i) => normalizeEmail(i.email)));
    for (const li of $('#member-list').children) {
      if (!pending.has(normalizeEmail(li.dataset.email)) || li.querySelector('.invite-open')) continue;
      li.querySelector('.member-name')?.append(el('span', { className: 'invite-open', textContent: t('sync-ui.einladungOffen'), title: t('sync-ui.hatDasLiederbuchNoch') }));
    }
  }

  /** Abo-Stand des geöffneten Buchs (zuletzt veröffentlicht, Link) – nur, wenn es eins gibt. */
  function renderAboState() {
    const s = prefs.get('aboPublished')[book.id];
    $('#abo-state').hidden = !s?.url;
    if (s?.url) {
      const when = s.publishedAt ? new Date(s.publishedAt).toLocaleString(lang, { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      $('#abo-state-text').textContent = t('sync-ui.xIstAlsAbo', { x: s.name || book.name, x2: when ? ` (${t('abo.standWhen', { when })})` : '', x3: s.auto ? t('sync-ui.undWirdAutomatischAktualisiert') : '' });
    }
    updateShareStart();
  }
  $('#abo-state-copy').onclick = async () => {
    const s = prefs.get('aboPublished')[book.id];
    const link = s?.url ? aboLink(shareUrl(), s.url) : '';
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast(t('sync-ui.aboLinkKopiert'));
    } catch {
      await askText(t('sync-ui.aboLinkZumKopieren'), link, { ok: t('common.done') });
    }
  };

  /** „Mit anderen teilen …“ nur, solange es weder Mitglieder noch ein Abo gibt. */
  function updateShareStart() {
    $('#publish-card').hidden = !$('#members').hidden || !$('#abo-state').hidden || Boolean(book.abo) || Boolean(book.readOnly);
  }


  // ---------- Verbinden / Trennen ----------

  function saveSetup() {
    const pairs = [['gdrive.clientId', '#sync-client-id'], ['gdrive.apiKey', '#sync-api-key'], ['gdrive.appId', '#sync-app-id']];
    let changed = false;
    for (const [key, sel] of pairs) {
      const v = $(sel).value.trim();
      if (v !== (localStorage.getItem(key) || '') && !(v === '' && !localStorage.getItem(key))) {
        if (v) localStorage.setItem(key, v);
        else localStorage.removeItem(key);
        changed = true;
      }
    }
    if (changed) build();
  }

  /** WebDAV-Felder übernehmen; liefert eine Fehlermeldung oder null. */
  function saveWebdav() {
    const url = $('#webdav-url').value.trim();
    const user = $('#webdav-user').value.trim();
    const pass = $('#webdav-pass').value;
    if (!url) return t('sync-ui.bitteDieWebdavAdresse');
    const problem = webdavUrlProblem(url);
    if (problem) return problem;
    const old = webdav();
    if (url !== old.url || user !== old.user || pass !== old.password) {
      localStorage.setItem(K('webdav.url'), url);
      localStorage.setItem(K('webdav.user'), user);
      if (pass) localStorage.setItem(K('webdav.pass'), pass);
      else localStorage.removeItem(K('webdav.pass'));
      build();
    }
    return null;
  }

  async function connect({ silent = false } = {}) {
    if (book.abo) {
      if (!silent) toast(t('sync-ui.einAboWirdNicht', { name: myBook().name }));
      return false;
    }
    if (kind() === 'webdav') return connectWebdav();
    if (kind() === 'dropbox') return connectDropbox();
    if (kind() === 'account') return connectAccount();
    saveSetup();
    if (!clientId()) {
      $('#sync-setup').open = true;
      $('#sync-client-id').focus();
      toast(t('sync-ui.bitteZuerstDieGoogle'));
      return false;
    }
    if (!provider.signedIn) {
      // Erste Anmeldung eines Liederbuchs (auch des persönlichen): Google zeigt die Kontoauswahl –
      // jedes Buch kann ein anderes Google-Konto nutzen
      const choose = !auth.known;
      // installierte App auf iPhone/iPad: Weiterleitung statt Fenster (siehe finishGoogle)
      if (prefersRedirect()) return redirectToGoogle({ silent: auth.known, choose });
      try {
        try {
          await provider.signIn({ silent: silent || auth.known, choose });
        } catch (err) {
          if (!(silent || auth.known)) throw err;
          await provider.signIn();
        }
      } catch (err) {
        toast(t('sync-ui.anmeldenFehlgeschlagenMessage', { message: err.message }));
        return false;
      }
    }
    return startGoogle();
  }

  /** Angemeldet: Abgleich starten (beim ersten Mal wandern die Lieder des Geräts nach Drive). */
  async function startGoogle() {
    const first = !connectedFlag();
    localStorage.setItem(K('sync.provider'), 'gdrive');
    if (first && !book.shared) await beforeConnect?.();
    if (engine.state === 'off') engine.start();
    else await engine.sync();
    if (first) toast(t('sync-ui.mitGoogleDriveVerbunden', { x: auth.account ? ` (${auth.account})` : '' }));
    if (first) setTimeout(() => offerDriveBooks({ force: true }), 3000); // nach der Meldung „verbunden“
    // Konto nachtragen (Anmeldungen von vor 2.2 kennen es noch nicht) und anzeigen
    if (!auth.account) auth.ensureAccount().then(() => render()).catch(() => {});
    if (dlg.open) renderMembers();
    return true;
  }

  /** Zur Google-Anmeldung weiterleiten; extra wird bis zur Rückkehr aufbewahrt. */
  async function redirectToGoogle({ silent = false, choose = false, extra = {}, via = auth } = {}) {
    try {
      await beforeSwitch?.(); // Ungespeichertes sichern, die Seite wird gleich verlassen
      location.assign(via.loginUrl({ silent, choose, extra: { bookId: book.id, ...extra } }));
    } catch (err) {
      toast(t('sync-ui.anmeldenFehlgeschlagenMessage', { message: err.message }));
    }
    return false;
  }

  /** Rückkehr von der Google-Anmeldung (#access_token=… in der Adresse) auswerten. */
  async function finishGoogle() {
    let saved = null;
    try {
      saved = auth.finishLogin(location.hash);
      if (!saved) return;
    } catch (err) {
      history.replaceState(null, '', location.pathname + location.search);
      // still ging nicht: mit Rückfrage – außer beim automatischen Erneuern, da bleibt es beim Tipp auf ☁
      if (err.retry && !err.saved?.auto) return redirectToGoogle({ extra: err.saved });
      if (err.saved?.auto) {
        render();
        return;
      }
      toast(t('sync-ui.anmeldenFehlgeschlagenMessage', { message: err.message }));
      render();
      return;
    }
    // Token nicht in der Adresse (und im Verlauf) lassen
    history.replaceState(null, '', location.pathname + location.search);
    // Weiterleitung klappt für diese Adresse: ab jetzt darf die App damit von selbst erneuern
    localStorage.setItem(REDIRECT_OK, googleRedirectUri());
    localStorage.removeItem(REDIRECT_BROKEN);
    if (saved.test) toast(t('sync-ui.weiterleitungKlapptAbgelaufeneAn'));
    if (saved.join) return joinDrive(saved.join);
    if (saved.bookId === book.id && kind() === 'gdrive') await startGoogle();
  }

  // ---------- Abgelaufene Google-Anmeldung von selbst erneuern ----------
  // Google gibt reinen Browser-Apps nur Tokens für eine Stunde. Das kleine Anmeldefenster darf nur nach
  // einem Tipp aufgehen – eine kurze Weiterleitung zu Google und zurück aber jederzeit: Wer zugestimmt hat
  // und im Browser bei Google angemeldet ist, ist nach einem Augenblick wieder da, ohne Rückfrage.
  // Klappt das nicht (abgemeldet, offline), bleibt es beim Tipp auf ☁ – und wird höchstens alle 10 Minuten
  // versucht, damit die App nicht immer wieder wegspringt.
  const RENEW_PAUSE = 10 * 60_000;
  // Ob die Weiterleitung für diese Adresse bei Google eingetragen ist: aus config.js oder weil sie hier
  // schon einmal geklappt hat. Kam man von einem automatischen Versuch nicht zurück (Google zeigte einen
  // Fehler), gilt sie als kaputt – kein weiterer Versuch, bis „Weiterleitung testen“ klappt.
  const REDIRECT_OK = 'gdrive.redirectOk';
  const REDIRECT_BROKEN = 'gdrive.redirectBroken';
  const RENEW_PENDING = 'gdrive.renewPending';
  const redirectReady = () => {
    const uri = googleRedirectUri();
    if (localStorage.getItem(REDIRECT_BROKEN) === uri) return false;
    return GOOGLE_REDIRECT_URIS.includes(uri) || localStorage.getItem(REDIRECT_OK) === uri;
  };

  /** Beim Start: Ist ein automatischer Versuch ohne Rückkehr geblieben? Dann nicht wieder versuchen. */
  function checkRenewFailed() {
    const pending = localStorage.getItem(RENEW_PENDING);
    if (!pending) return;
    localStorage.removeItem(RENEW_PENDING);
    if (/access_token=|[#&]error=/.test(location.hash)) return; // zurück von Google: finishGoogle wertet aus
    localStorage.setItem(REDIRECT_BROKEN, pending);
    setTimeout(() => toast(t('sync-ui.automatischBeiGoogleAnmelden')), 1500);
  }

  /** Weiterleitung zum Erneuern starten, wenn nötig und möglich; true = die Seite wird gleich verlassen. */
  function renewGoogle() {
    if (book.abo || kind() !== 'gdrive' || !clientId() || !auth.known || auth.signedIn || !redirectReady()) return false;
    if (!(book.shared || connectedFlag()) || navigator.onLine === false) return false;
    if (/access_token=|[#&]error=/.test(location.hash)) return false; // kommt gerade von Google zurück
    const last = Number(localStorage.getItem(K('sync.autoRenewAt')) || 0);
    if (Date.now() - last < RENEW_PAUSE) return false;
    localStorage.setItem(K('sync.autoRenewAt'), String(Date.now()));
    localStorage.setItem(RENEW_PENDING, googleRedirectUri());
    redirectToGoogle({ silent: true, extra: { auto: true } });
    return true;
  }

  // Zurück in der App (lag z. B. stundenlang im Hintergrund): ebenso erneuern – aber nicht mitten im
  // Tippen, in einem Dialog oder im Spielmodus
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || auth?.signedIn !== false) return;
    if (document.querySelector('dialog[open]') || !$('#play-view')?.hidden) return;
    const a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    renewGoogle();
  });

  // ---------- Einladung per Link öffnen (#drive=<Datei-ID>) ----------

  /** Link aus der Einladungs-Mail: <App>#drive=<Datei-ID> */
  const inviteLink = (fileId) => `${shareUrl()}#drive=${encodeURIComponent(fileId)}`;

  function checkDriveHash() {
    const m = /^#drive=([^&]+)/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    const fileId = decodeURIComponent(m[1]);
    const known = listBooks().find((b) => b.fileId === fileId);
    if (known) {
      if (known.id !== book.id) switchTo(known.id);
      return;
    }
    addInvite({ fileId, link: true });
    books.open();
  }

  // ---------- Offene Einladungen: per Link geöffnet oder aus dem Briefkasten (sync/invite-box.js) ----------
  // Beim Start sieht die App für alle Google-Adressen dieses Geräts im Briefkasten nach. Offene Einladungen
  // stehen oben im Dialog „Liederbücher“, jede mit Öffnen und Ablehnen.

  /** @type {{fileId: string, name?: string, from?: string, email?: string, link?: boolean}[]} */
  let invites = [];

  function addInvite(inv) {
    invites = [inv, ...invites.filter((x) => x.fileId !== inv.fileId)];
    books.refresh();
  }

  /** Einladung aus der Liste nehmen (angenommen oder abgelehnt) und den Briefkasten aufräumen. */
  function dropInvite(fileId) {
    const inv = invites.find((x) => x.fileId === fileId);
    invites = invites.filter((x) => x.fileId !== fileId);
    if (inv?.email) clearInvite(inv.email, fileId).catch(() => {});
    books.refresh();
    return inv;
  }

  /** Google-Adressen, mit denen auf diesem Gerät schon angemeldet wurde. */
  function knownAccounts() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/^gdrive\.account(:|$)/.test(k) && localStorage.getItem(k)) out.push(localStorage.getItem(k));
    }
    return out;
  }

  async function checkInvites() {
    const emails = knownAccounts();
    if (!emails.length || !clientId()) return;
    let found;
    try {
      found = await fetchInvites(emails);
    } catch (err) {
      console.warn('Einladungen nachsehen:', err);
      return;
    }
    const known = new Set(listBooks().map((b) => b.fileId).filter(Boolean));
    const declined = new Set(prefs.get('invitesDeclined'));
    for (const inv of found) {
      // schon angenommen (auch auf diesem Gerät über den Link): wegräumen
      if (known.has(inv.fileId)) clearInvite(inv.email, inv.fileId).catch(() => {});
    }
    const fresh = found.filter((inv) => !known.has(inv.fileId) && !declined.has(inv.fileId));
    if (!fresh.length) return;
    for (const inv of fresh.reverse()) addInvite(inv);
    const first = invites[0];
    const text = invites.length > 1
      ? t('sync-ui.duHastLengthEinladungen', { length: invites.length })
      : t('sync-ui.xZumLiederbuchX2', { x: first.from ? t('sync-ui.fromHatDich', { from: first.from }) : t('sync-ui.duWurdest'), x2: first.name || t('books.gemeinsamesLiederbuch') });
    toast(text, { action: t('tabs.preview'), ms: 15000, onAction: () => books.open() });
  }

  /** Einladung ablehnen: nicht mehr zeigen und aus dem Briefkasten nehmen. */
  function declineInvite(fileId) {
    const inv = dropInvite(fileId);
    if (!inv) return;
    if (!inv.link) prefs.set('invitesDeclined', [...prefs.get('invitesDeclined'), fileId].slice(-50));
    toast(t('sync-ui.einladungXAbgelehnt', { x: inv.name ? t('sync-ui.zuName', { name: inv.name }) : '' }));
  }

  /**
   * Geteiltes Liederbuch öffnen: anmelden (falls nötig), Datei in der Google-Dateiauswahl bestätigen
   * (erst dann darf die App sie lesen), Rechte abfragen, als Liederbuch eintragen.
   */
  async function joinDrive(fileId = '') {
    saveSetup();
    const ja = joinAuth();
    if (!ja.signedIn) {
      if (prefersRedirect()) return redirectToGoogle({ choose: true, via: ja, extra: { join: fileId } });
      try {
        await ja.signIn({ choose: true });
      } catch (err) {
        toast(t('sync-ui.anmeldenFehlgeschlagenMessage', { message: err.message }));
        return;
      }
    }
    // Der Cloud-Dialog liegt als modaler Dialog immer obenauf – die Google-Dateiauswahl käme nicht
    // davor. Also vorher schließen; bei Abbruch oder Fehler wieder öffnen.
    const reopen = [dlg, booksDlg].find((d) => d.open);
    reopen?.close();
    try {
      const picker = driveFor({ shared: true, fileId }, ja);
      // Mit „✕ Schließen“ geschlossen: meist zeigte Google darin einen Fehler – kurz erklären, was hilft
      const onForcedClose = () => toast(
        t('sync-ui.zeigteDieGoogleAuswahl')
          + t('sync-ui.anderenBrowserOderAuf')
          + t('sync-ui.fuerGoogleLockern'),
        { ms: 15000 },
      );
      const file = await picker.pickShared({ fileId, onForcedClose });
      if (!file) {
        if (reopen) reopenDialog(reopen);
        return;
      }
      dropInvite(fileId);
      dropInvite(file.id);
      const meta = await driveFor({ shared: true, fileId: file.id }, ja).info();
      const readOnly = !meta?.capabilities?.canEdit;
      const joined = addSharedBook({ fileId: file.id, name: driveBookName(file.name, meta?.owners?.[0]?.displayName), readOnly, ownAuth: true });
      // Die Anmeldung, mit der die Einladung geöffnet wurde, gehört ab jetzt diesem Liederbuch
      for (const [from, base] of [[ja.tokenKey, 'gdrive.token'], [ja.accountKey, 'gdrive.account']]) {
        const v = localStorage.getItem(from);
        if (v) localStorage.setItem(bookKey(joined, base), v);
        localStorage.removeItem(from);
      }
      toast(t('sync-ui.nameGeoeffnetX', { name: joined.name, x: readOnly ? t('sync-ui.nurLesen') : '' }));
      await switchTo(joined.id);
    } catch (err) {
      if (reopen && !reopen.open) reopenDialog(reopen);
      if (/API-Schlüssel/.test(err.message)) $('#sync-setup').open = true;
      toast(t('sync-ui.oeffnenFehlgeschlagenMessage', { message: err.message }));
    }
  }

  /**
   * Verbindungsfehler im Dialog stehen lassen (nicht nur kurz als Meldung): was schiefging,
   * was zu tun ist, und das betroffene Feld markieren.
   */
  function showProblem(message) {
    const m = String(message || '').replace(/[.\s]+$/, '');
    let field = null;
    let tip = '';
    if (/Passwort falsch|password|401/i.test(m)) {
      field = '#webdav-pass';
      tip = t('sync-ui.benutzernameUndPasswortPruefen');
    } else if (/Berechtigung|permission|403/i.test(m)) {
      field = '#webdav-user';
      tip = t('sync-ui.derBenutzerDarfIn');
    } else if (/nicht erreichbar|not reachable|Adresse|address|PROPFIND|404|405/i.test(m)) {
      field = '#webdav-url';
      tip = /PROPFIND|405/.test(m)
        ? t('sync-ui.dieAdresseZeigtAuf')
        : t('sync-ui.tippLiegtDerOrdner');
    } else if (/Offline/.test(m)) {
      tip = t('sync-ui.diesesGeraetHatGerade');
    }
    for (const id of ['#webdav-url', '#webdav-user', '#webdav-pass']) $(id).classList.toggle('invalid', id === field);
    $('#sync-status').dataset.state = 'error';
    $('#sync-status-title').textContent = t('sync-ui.verbindenFehlgeschlagen');
    $('#sync-status-text').textContent = tip ? `${m}. ${tip}` : m;
    if (field) $(field).focus();
  }
  for (const id of ['#webdav-url', '#webdav-user', '#webdav-pass']) $(id).addEventListener('input', (e) => e.target.classList.remove('invalid'));

  async function connectWebdav() {
    const problem = saveWebdav();
    if (problem) {
      showProblem(problem);
      $('#webdav-url').classList.add('invalid');
      $('#webdav-url').focus();
      return false;
    }
    try {
      await provider.signIn();
    } catch (err) {
      if (engine.state === 'auth') render();
      showProblem(err.message);
      if (!dlg.open) toast(t('sync-ui.verbindenFehlgeschlagenMessage', { message: err.message }));
      return false;
    }
    const first = !connectedFlag();
    localStorage.setItem(K('sync.provider'), 'webdav');
    if (first) await beforeConnect?.();
    if (engine.state === 'off') engine.start();
    else await engine.sync();
    if (first) toast(t('sync-ui.mitHostVerbunden', { host: provider.host }));
    return true;
  }

  /** Mit dem eigenen Konto anmelden (falls nötig) und dieses Liederbuch darüber abgleichen. */
  async function connectAccount() {
    if (!(await account.submit())) return false;
    const first = !connectedFlag();
    localStorage.setItem(K('sync.provider'), 'account');
    if (first) await beforeConnect?.();
    if (engine.state === 'off') engine.start();
    else await engine.sync();
    if (first) toast(t('account.connected'));
    return true;
  }
  account.onMode(() => render());
  $('#account-submit').onclick = () => connect();
  $('#sync-reconnect').onclick = () => connect();

  /** Dropbox-App-Schlüssel übernehmen (neu bauen, wenn er sich geändert hat). */
  function saveDropbox() {
    const v = $('#dropbox-app-key').value.trim();
    if (v === (localStorage.getItem('dropbox.appKey') || '')) return;
    if (v) localStorage.setItem('dropbox.appKey', v);
    else localStorage.removeItem('dropbox.appKey');
    build();
  }

  /** Verbunden (nach der Anmeldung oder mit noch gültigem Langzeit-Token): Abgleich starten. */
  async function startDropbox() {
    const first = !connectedFlag();
    localStorage.setItem(K('sync.provider'), 'dropbox');
    if (first) await beforeConnect?.();
    if (engine.state === 'off') engine.start();
    else await engine.sync();
    if (first) toast(t('sync-ui.mitDropboxVerbunden'));
    return true;
  }

  /** Zu Dropbox weiterleiten; die Seite kommt danach mit ?code=… zurück (siehe finishDropbox). */
  async function connectDropbox() {
    saveDropbox();
    if (!appKey()) {
      $('#dropbox-setup').open = true;
      $('#dropbox-app-key').focus();
      toast(t('sync-ui.bitteZuerstDenDropbox'));
      return false;
    }
    if (provider.signedIn) return startDropbox();
    try {
      await beforeSwitch?.(); // Ungespeichertes sichern, die Seite wird gleich verlassen
      location.assign(await provider.loginUrl({ bookId: book.id }, { choose: !connectedFlag() }));
    } catch (err) {
      toast(t('sync-ui.verbindenFehlgeschlagenMessage', { message: err.message }));
    }
    return false;
  }

  /** Rückkehr von der Dropbox-Anmeldung (?code=…&state=… in der Adresse) auswerten. */
  async function finishDropbox() {
    const query = new URLSearchParams(location.search);
    if (!query.has('state') || !(query.has('code') || query.has('error'))) return;
    // Code nicht in der Adresse (und im Verlauf) lassen
    history.replaceState(null, '', location.pathname + location.hash);
    if (kind() !== 'dropbox') return;
    try {
      const saved = await provider.finishLogin(query);
      if (saved && saved.bookId === book.id) await startDropbox();
    } catch (err) {
      toast(t('sync-ui.verbindenFehlgeschlagenMessage', { message: err.message }));
      render();
    }
  }

  // Speicherort wählen (nur solange nicht verbunden)
  $('#sync-provider').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]');
    if (!b || b.disabled || b.dataset.value === kind() || engine.state !== 'off') return;
    localStorage.setItem(K('sync.kind'), b.dataset.value);
    build();
    render();
    renderMembers();
  });

  $('#sync-connect').onclick = () => connect({ silent: engine?.state === 'auth' });
  $('#sync-now').onclick = () => engine.sync();
  $('#webdav-forget').onclick = async () => {
    if (!(await askConfirm(t('sync-ui.webdavZugangsdatenLoeschen'), { text: t('sync-ui.adresseBenutzernameUndPasswort', { url: webdav().url }), ok: t('common.delete'), danger: true }))) return;
    for (const k of ['webdav.url', 'webdav.user', 'webdav.pass']) localStorage.removeItem(K(k));
    for (const id of ['#webdav-url', '#webdav-user', '#webdav-pass']) $(id).value = '';
    build();
    render();
    toast(t('sync-ui.webdavZugangsdatenGeloescht'));
  };

  $('#sync-disconnect').onclick = async () => {
    const where = { webdav: 'WebDAV', dropbox: t('books-ui.dropbox'), account: t('account.title') }[kind()] || t('sync-ui.googleDrive');
    if (!(await askConfirm(t('sync-ui.vonWhereTrennen', { where }), {
      text: t('sync-ui.nameWirdDannNicht', { name: book.name }),
      ok: t('sync-ui.trennen'), danger: true,
    }))) return;
    if (kind() !== 'webdav') disconnected = kind(); // WebDAV braucht erst wieder das Passwort
    provider.signOut();
    engine.stop();
    localStorage.removeItem(K('sync.provider'));
    if (kind() === 'webdav') {
      // Passwort nicht auf dem Gerät liegen lassen; Adresse und Name bleiben für später
      localStorage.removeItem(K('webdav.pass'));
      $('#webdav-pass').value = '';
      build();
      render();
    }
    $('#members').hidden = true;
    updateShareStart();
    toast(t('sync-ui.abgleichGetrenntDieLieder'));
  };

  /** Gemeinsames Liederbuch auf diesem Gerät entfernen. */
  async function leaveBook() {
    const owner = info?.ownedByMe || (await provider.info().catch(() => null))?.ownedByMe;
    const text = owner
      ? t('sync-ui.dieDateiBleibtIn')
      : t('sync-ui.dieAnderenMitgliederBehalten');
    if (!(await askConfirm(t('sync-ui.nameAufDiesemGeraet', { name: book.name }), { text, ok: t('books-ui.entfernen2'), danger: true }))) return;
    removeBook(book.id);
    deleteBookData(book.dbName);
    await switchTo(homeBook().id);
  }

  $('#invite-ok').onclick = async () => {
    const email = $('#invite-email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      $('#invite-email').focus();
      toast(t('sync-ui.bitteEineGueltigeE'));
      return;
    }
    const role = $('#invite-role').value;
    const message = t('sync-ui.duBistZumLiederbuch', { name: book.name, x: role === 'reader' ? t('sync-ui.nurLesen2') : '' })
      + t('sync-ui.oeffneDiesenLinkMelde', { inviteLink: inviteLink(provider.fileId) });
    try {
      await provider.invite(email, message, role);
      $('#invite-email').value = '';
      toast(t('sync-ui.einladungAnEmailVerschickt', { email }));
      // zusätzlich in den Briefkasten: die App der Person zeigt die Einladung beim nächsten Start
      postInvite({ email, fileId: provider.fileId, name: book.name, from: auth.account || '', role })
        .catch((err) => console.warn('Einladung in den Briefkasten legen:', err));
      renderMembers();
    } catch (err) {
      toast(t('sync-ui.einladenFehlgeschlagenMessage', { message: err.message }));
    }
  };
  // Einladungslink kopieren oder teilen (Messenger) – öffnet nur für per E-Mail Eingeladene
  const inviteText = () => t('sync-ui.duBistZumLiederbuch2', { name: book.name })
    + t('sync-ui.googleKontoAnAn', { inviteLink: inviteLink(provider.fileId) });
  $('#invite-copy').onclick = async () => {
    if (!provider?.fileId) return toast(t('sync-ui.dasLiederbuchLiegtNoch'));
    try {
      await navigator.clipboard.writeText(inviteLink(provider.fileId));
      toast(t('sync-ui.einladungslinkKopiertOeffnetFuer'), { ms: 5000 });
    } catch {
      await askText(t('sync-ui.einladungslinkZumKopieren'), inviteLink(provider.fileId), { ok: t('common.done') });
    }
  };
  $('#invite-share').hidden = !navigator.share;
  $('#invite-share').onclick = async () => {
    if (!provider?.fileId) return toast(t('sync-ui.dasLiederbuchLiegtNoch'));
    try {
      await navigator.share({ title: t('sync-ui.liederbuchName', { name: book.name }), text: inviteText() });
    } catch (err) {
      if (err?.name !== 'AbortError') toast(t('sync-ui.teilenFehlgeschlagenMessage', { message: err.message }));
    }
  };
  $('#invite-email').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('#invite-ok').click();
    }
  });

  // ---------- Leiste „nur lesen“ (geteiltes Liederbuch mit Leserechten) ----------

  function setupReadOnlyBar() {
    document.body.dataset.readonly = 'drive';
    $('#abo-bar').hidden = false;
    $('#publish-card').hidden = true;
    $('#abo-bar-title').textContent = t('sync-ui.nurLesen3');
    const status = () => {
      const st = engine.state;
      $('#abo-bar-status').textContent = st === 'idle'
        ? t('sync-ui.googleDriveStandFmttime', { fmtTime: fmtTime(engine.lastSync) })
        : st === 'auth' ? t('sync-ui.googleDriveAnmeldungNoetig') : t('sync-ui.googleDriveX', { x: TITLES[st] });
    };
    engine.addEventListener('status', status);
    status();
    $('#abo-refresh').onclick = () => (engine.state === 'auth' || engine.state === 'off' ? connect({ silent: true }) : engine.sync());
    $('#abo-leave').onclick = () => leaveBook();
    $('#abo-home').onclick = () => switchTo(myBook().id);
  }

  // ---------- Dialog ----------

  /** Abgleich- und Teilen-Teil des Dialogs füllen (bei jedem Öffnen des Dialogs „Liederbücher“). */
  function prepareCloud() {
    $('#sync-client-id').value = clientId();
    $('#sync-api-key').value = apiKey();
    $('#sync-app-id').value = appId();
    $('#sync-setup').open = !clientId();
    $('#dropbox-app-key').value = appKey();
    $('#dropbox-setup').open = !appKey();
    account.prepare();
    const w = webdav();
    $('#webdav-url').value = w.url;
    $('#webdav-user').value = w.user;
    $('#webdav-pass').value = w.password;
    render();
    renderMembers();
    renderAboState();
  }

  /** Dialog „Liederbücher“ beim geöffneten Buch (Abgleich und Teilen) öffnen. */
  function openDialog() {
    books.open({ cloud: true });
  }

  const reopenDialog = () => openDialog();

  // „Weiterleitung testen“ (Google-Einrichtung): einmal per Weiterleitung anmelden; klappt es, erneuert die
  // App ab dann von selbst. Ist die Adresse bei Google nicht eingetragen, zeigt Google einen Fehler –
  // zurück in der App steht dann der Hinweis (checkRenewFailed).
  $('#sync-redirect-test').onclick = () => {
    if (!clientId()) return toast(t('sync-ui.bitteZuerstDieGoogle'));
    localStorage.removeItem(REDIRECT_BROKEN);
    localStorage.setItem(RENEW_PENDING, googleRedirectUri());
    redirectToGoogle({ extra: { test: true } });
  };

  // Abgelaufene Anmeldung: Klick auf den Cloud-Knopf erneuert sie direkt
  btn.onclick = async () => {
    if (engine?.state === 'auth' && kind() === 'gdrive' && (await connect({ silent: true }))) return;
    openDialog();
  };
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());

  // Liederbücher (books-ui.js): bekommt vom Cloud-Teil nur, was es braucht
  const books = setupBooks({
    book, repo, toast, beforeSync, beforeSwitch, leaveAbo, refreshAbo, openSubscribe,
    cloud: {
      openDialog,
      leaveBook,
      renamed(name) {
        nameStore.renamed(name);
        render();
      },
      stop() {
        engine?.stop();
        provider?.signOut?.();
      },
      join: joinDrive,
      invites: () => invites,
      declineInvite,
      findInDrive,
      prepare: prepareCloud,
      googleReady: () => Boolean(clientId()),
    },
  });
  const { switchTo } = books;

  build();
  render();
  if (book.readOnly) setupReadOnlyBar();
  // Abo: wird über das Abo aktualisiert, nie mit der eigenen Cloud abgeglichen.
  // Geteilte Liederbücher gehören immer zu Google Drive: abgleichen, sobald einmal angemeldet.
  const autoStart = book.shared ? auth.known : connectedFlag();
  checkRenewFailed();
  // Google-Anmeldung abgelaufen (gilt nur eine Stunde): beim Öffnen still erneuern statt auf ☁ zu warten
  if (!book.abo && autoStart && configured() && !renewGoogle()) engine.start();
  // Konto des Buchs nachtragen, falls die Anmeldung von vor 2.2 stammt (für die Anzeige im Dialog)
  if (kind() === 'gdrive' && auth.signedIn && !auth.account) auth.ensureAccount().then(() => render()).catch(() => {});
  finishDropbox();
  finishGoogle();
  checkDriveHash();
  setTimeout(checkInvites, 3000); // nach dem Start, ohne ihn aufzuhalten
  addEventListener('hashchange', checkDriveHash);
  if (localStorage.getItem('openSyncDialog')) {
    localStorage.removeItem('openSyncDialog');
    openDialog();
  }
  return {
    get engine() { return engine; },
    /** Für „Mit anderen teilen“: wo das geöffnete Buch liegt und ob es verbunden ist. */
    shareState: () => ({ kind: kind(), connected: Boolean(engine && engine.state !== 'off' && connectedFlag()), shared: Boolean(book.shared) }),
    /**
     * Cloud-Dialog öffnen. provider: Speicherort vorwählen (nur solange nicht verbunden);
     * members: zu „Mitglieder“ springen und das E-Mail-Feld aktivieren (gemeinsames Liederbuch).
     */
    async openCloud({ provider = null, members = false } = {}) {
      if (provider && provider !== kind() && (!engine || engine.state === 'off')) {
        localStorage.setItem(K('sync.kind'), provider);
        build();
      }
      openDialog();
      if (!members) return;
      await renderMembers();
      if ($('#members').hidden) return;
      $('#members').scrollIntoView({ block: 'center' });
      $('#invite-email').focus();
    },
    /** „Neues Liederbuch“ mit Speicherort und „Lieder übernehmen“ vorausgefüllt. */
    openNewBook: books.openNew,
  };
}
