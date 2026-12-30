// „Direkt-Abgleich“ (im Code: Konto, account) im Cloud-Dialog: anmelden mit 12 Wörtern, abmelden. Name und Passwort (anlegen, anmelden, vergessen,
// ändern, Konto löschen) erscheinen erst, wenn ein Kontoserver eingetragen ist (passwordLogin).
// Das Konto gilt für alle Liederbücher dieses Geräts; welche davon es abgleicht,
// entscheidet der Speicherort je Buch (sync-ui.js).
//
// Verschlüsselung und Server: sync/account.js. Datenbank und Relay: sync/evolu-db.js (erst bei Bedarf geladen).

import { t } from './i18n/index.js';
import { bookKey, listBooks } from './books.js';
import { prefs } from './prefs.js';
import { AccountClient, AccountError, MIN_PASSWORD, normalizeName, normalizeServer, normalizeWords, relayUrl } from './sync/account.js';
import { connectedVia } from './sync/book-settings.js';
import { ACCOUNT_SERVER } from './sync/config.js';
import { $, askConfirm, askText } from './ui/dom.js';

const loadEvolu = () => import('./sync/evolu-db.js');

/**
 * Konto-Bereich einrichten.
 * @param {{toast: Function, onChange: () => void, onSignOut: () => void, reload: () => void}} opts
 *   onChange: ein anderes Gerät hat etwas geändert; onSignOut: abgemeldet (Abgleich beenden);
 *   reload: Evolu braucht ein Neuladen der Seite
 */
export function setupAccount({ toast, onChange, onSignOut, reload }) {
  // Name und Passwort brauchen einen Kontoserver: ACCOUNT_SERVER (für alle) oder „accountServer“ (nur dieses Gerät)
  const passwordLogin = () => Boolean(ACCOUNT_SERVER || prefs.get('accountServer'));
  const startMode = () => (passwordLogin() ? 'login' : 'words');
  let mode = startMode(); // login | register | words | reset
  let change = ''; // angemeldet: '' | password | delete
  let db = null; // Promise der geöffneten Datenbank
  let busy = false;

  const session = () => prefs.get('account');
  const signedIn = () => Boolean(session().words);
  const serverInput = () => ACCOUNT_SERVER || $('#account-server').value;

  /** Beschriftung des Hauptknopfs. */
  const action = () => (signedIn() ? t('books.verbinden')
    : { login: t('header.cloud.login'), register: t('account.register'), words: t('books.verbinden'), reset: t('account.setPassword') }[mode]);

  function render() {
    const s = session();
    if (!passwordLogin()) mode = 'words';
    $('#account-mode').hidden = !passwordLogin();
    $('#account-submit').textContent = action();
    $('#account-out').hidden = signedIn();
    $('#account-in').hidden = !signedIn();
    for (const b of $('#account-mode').querySelectorAll('button')) {
      b.setAttribute('aria-checked', String(b.dataset.value === mode || (mode === 'reset' && b.dataset.value === 'login')));
    }
    const words = mode === 'words';
    const show = (id, on) => { $(id).hidden = !on; };
    show('#account-server-row', !words && !ACCOUNT_SERVER);
    show('#account-name-row', !words);
    show('#account-pass-row', !words);
    show('#account-pass2-row', mode === 'register' || mode === 'reset');
    show('#account-code-row', mode === 'register');
    show('#account-words-row', words || mode === 'reset');
    show('#account-new-words', words);
    show('#account-steps', words);
    show('#account-forgot', mode === 'login');
    $('#account-pass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    $('#account-hint').textContent = { login: t('account.hintLogin'), register: t('account.hintRegister', { min: MIN_PASSWORD }), words: t('account.hintWords'), reset: t('account.hintReset') }[mode];

    $('#account-who').textContent = s.name ? t('account.signedInAs', { name: s.name, host: new URL(s.server).host }) : t('account.signedInWords');
    show('#account-change-password', Boolean(s.name));
    show('#account-delete', Boolean(s.name));
    show('#account-change', Boolean(change));
    show('#account-new-row', change === 'password');
    $('#account-change-text').textContent = change === 'delete' ? t('account.deleteText') : t('account.changeText');
    $('#account-change-ok').textContent = change === 'delete' ? t('account.deleteOk') : t('account.changeOk');
  }

  const fail = (message, field) => {
    toast(message, { ms: 6000 });
    if (field) $(field).focus();
    return false;
  };

  /** Neues Passwort prüfen (lang genug, zweimal gleich). */
  function passwordProblem(first, second) {
    if ($(first).value.length < MIN_PASSWORD) return fail(t('account.passwordShort', { min: MIN_PASSWORD }), first);
    if ($(first).value !== $(second).value) return fail(t('account.passwordDiffers'), second);
    return null;
  }

  function clearSecrets() {
    for (const id of ['#account-pass', '#account-pass2', '#account-words', '#account-old', '#account-new', '#account-new2']) $(id).value = '';
  }

  /** 12 Wörter zum Aufschreiben zeigen. */
  const showWords = (words) => askText(t('account.wordsTitle'), words, { text: t(passwordLogin() ? 'account.wordsText' : 'account.wordsOnly'), ok: t('common.done') });

  async function submitWords() {
    const words = normalizeWords($('#account-words').value);
    if (!words) return fail(t('account.wordsMissing'), '#account-words');
    if (!(await loadEvolu()).validWords(words)) return fail(t('account.wordsInvalid'), '#account-words');
    prefs.set('account', { name: '', server: '', words });
    return true;
  }

  async function submitServer() {
    const server = normalizeServer(serverInput());
    if (!server) return fail(t('account.serverInvalid'), '#account-server');
    const name = normalizeName($('#account-name').value);
    if (!name) return fail(t('sync.account.name'), '#account-name');
    const password = $('#account-pass').value;
    if (mode !== 'login' && passwordProblem('#account-pass', '#account-pass2') === false) return false;
    if (!password) return fail(t('account.passwordMissing'), '#account-pass');
    const client = new AccountClient(server);
    let words;
    if (mode === 'login') words = await client.login(name, password);
    else {
      const evolu = await loadEvolu();
      if (mode === 'register') {
        words = evolu.newWords();
        await client.register({ name, password, words, owner: evolu.ownerIdOf(words), code: $('#account-code').value.trim() });
      } else {
        words = normalizeWords($('#account-words').value);
        if (!evolu.validWords(words)) return fail(t('account.wordsInvalid'), '#account-words');
        await client.reset(name, words, password);
      }
    }
    prefs.set('accountServer', server);
    prefs.set('account', { name, server, words });
    if (mode === 'register') await showWords(words);
    return true;
  }

  /**
   * Eingaben auswerten und anmelden (Knopf „Anmelden“, „Konto anlegen“ …).
   * @returns {Promise<boolean>} angemeldet
   */
  async function submit() {
    if (signedIn()) return true;
    if (busy) return false;
    busy = true;
    $('#account-submit').disabled = true;
    try {
      const ok = await (mode === 'words' ? submitWords() : submitServer());
      if (ok) {
        mode = startMode();
        clearSecrets();
      }
      return ok;
    } catch (err) {
      return fail(err instanceof AccountError ? err.message : t('sync-ui.anmeldenFehlgeschlagenMessage', { message: err.message }));
    } finally {
      busy = false;
      $('#account-submit').disabled = false;
      render();
    }
  }

  /** Datenbank des Kontos (einmal je Seite geöffnet). */
  function open() {
    const { words, server } = session();
    db ||= loadEvolu().then((e) => e.openEvolu({
      words, relay: relayUrl(server), onChange, reload, onOneTab: () => toast(t('account.oneTab'), { ms: 9000 }),
    })).catch((err) => {
      db = null; // beim nächsten Abgleich noch einmal versuchen
      throw err;
    });
    return db;
  }

  async function signOut() {
    const opened = await open().catch(() => null);
    onSignOut();
    for (const b of listBooks()) if (connectedVia(b) === 'account') localStorage.removeItem(bookKey(b, 'sync.provider'));
    prefs.set('account', {});
    prefs.set('accountOffered', []);
    db = null;
    change = '';
    clearSecrets();
    await opened?.deleteLocal().catch((err) => console.warn('Kopie des Kontos löschen:', err));
    render();
  }

  async function submitChange() {
    if (busy) return;
    const { name, server } = session();
    const client = new AccountClient(server);
    const old = $('#account-old').value;
    if (!old) return fail(t('account.passwordMissing'), '#account-old');
    if (change === 'password' && passwordProblem('#account-new', '#account-new2') === false) return;
    if (change === 'delete' && !(await askConfirm(t('account.deleteTitle', { name }), { text: t('account.deleteConfirm'), ok: t('account.deleteOk'), danger: true }))) return;
    busy = true;
    try {
      if (change === 'password') {
        await client.changePassword(name, old, $('#account-new').value);
        change = '';
        clearSecrets();
        toast(t('account.changed'));
      } else {
        await client.remove(name, old);
        await signOut();
        toast(t('account.deleted'), { ms: 6000 });
      }
    } catch (err) {
      fail(err.message);
    } finally {
      busy = false;
      render();
    }
  }

  const setMode = (m) => {
    mode = m;
    render();
    onModeChange();
  };
  let onModeChange = () => {};
  $('#account-mode').onclick = (e) => {
    const value = e.target.closest('button[data-value]')?.dataset.value;
    if (value) setMode(value);
  };
  $('#account-forgot').onclick = () => setMode('reset');
  $('#account-new-words').onclick = async () => {
    const words = (await loadEvolu()).newWords();
    $('#account-words').value = words;
    await showWords(words);
  };
  $('#account-show-words').onclick = () => showWords(session().words);
  const toggle = (value) => () => {
    change = change === value ? '' : value;
    render();
    if (change) $('#account-old').focus();
  };
  $('#account-change-password').onclick = toggle('password');
  $('#account-delete').onclick = toggle('delete');
  $('#account-change-ok').onclick = submitChange;
  $('#account-signout').onclick = async () => {
    if (!(await askConfirm(t('account.signOutTitle'), { text: session().name ? t('account.signOutText') : t('account.signOutWords'), ok: t('account.signOut'), danger: true }))) return;
    await signOut();
    toast(t('account.signedOut'));
  };

  return {
    submit,
    open,
    get signedIn() { return signedIn(); },
    /** Kurz, womit man angemeldet ist („anna“ oder „12 Wörter“). */
    get label() { return session().name || (signedIn() ? t('account.words') : ''); },
    /** Beschriftung für „Verbinden“ im Status-Kasten. */
    get action() { return action(); },
    /** Felder füllen und Ansicht auffrischen (beim Öffnen des Dialogs). */
    prepare() {
      $('#account-server').value = prefs.get('accountServer');
      if (passwordLogin() && mode === 'words') mode = 'login';
      render();
    },
    render,
    onMode(fn) { onModeChange = fn; },
  };
}
