// Text einfügen: Akkorde-über-Text (z. B. von Ultimate Guitar) oder ChordPro wird zu Liedern.
// Auch Strg+V irgendwo in der App und das Lesezeichen „Ins Liederbuch“ landen hier.
// Mit Mundharmonika: zweite Fassung mit Harp-Tabs dazu – beide werden ein Lied (formats/merge-versions.js).

import { t } from '../i18n/index.js';
import { parseChordPro } from '../core/chordpro.js';
import { pastedToSongs } from '../formats/paste-import.js';
import { countMarks, mergeVersions } from '../formats/merge-versions.js';
import { bookmarkletHref, readUgHash, ugDataToText, ugHashFromLink } from '../formats/ug-bookmarklet.js';
import { prefs } from '../prefs.js';
import { detectPlatform } from './install-help.js';
import { renderSong } from '../render/song-view.js';
import { applySettings, loadSettings } from '../settings/settings.js';
import { repo, services } from './app-state.js';
import { $, $$, el, anyDialogOpen, closeOnBackdrop, isTyping, toast } from './dom.js';
import { addSongs, countDuplicates } from './add-songs.js';
import { setView } from './view.js';

const dialog = $('#import-dialog');
const preview = $('#imp-preview');
let existing = []; // vorhandene Lieder, für den Hinweis auf Doppelte

const mergeBox = $('#imp-merge');
let mergeNote = ''; // was beim Zusammenführen passiert ist (für die Zeile unter dem Text)

/**
 * Zwei Fassungen zu einem Lied: welche die Akkorde und welche die Harp-Tabs hat, wird gezählt.
 * @returns {{chordpro: string, title: string, artist: string}[]}
 */
function mergedSongs(override) {
  const first = pastedToSongs($('#imp-text').value, override);
  const second = pastedToSongs($('#imp-text2').value);
  if (!first.length || !second.length) {
    mergeNote = first.length || second.length ? t('paste.zweiteFassungFehltNoch') : '';
    return first.length ? first : second;
  }
  const [a, b] = [first[0], second[0]];
  const ca = countMarks(a.chordpro);
  const cb = countMarks(b.chordpro);
  // Die Fassung mit verhältnismäßig mehr Harp-Tabs liefert die Tabs
  const harpShare = (c) => c.harp / Math.max(1, c.harp + c.chords);
  const firstIsHarp = harpShare(ca) > harpShare(cb);
  const [chords, harp] = firstIsHarp ? [b, a] : [a, b];
  const r = mergeVersions(chords.chordpro, harp.chordpro);
  // Titel/Interpret aus den Feldern gehen vor
  for (const key of ['title', 'artist']) {
    if (!override[key]) continue;
    const line = `{${key}: ${override[key].replace(/[{}]/g, '')}}`;
    const re = new RegExp(`^\\{${key}:[^}]*\\}$`, 'm');
    r.chordpro = re.test(r.chordpro) ? r.chordpro.replace(re, line) : `${line}
${r.chordpro}`;
  }
  const meta = parseChordPro(r.chordpro).meta;
  const which = (isFirst) => (isFirst ? 'oben' : 'unten');
  const notes = [t('paste.zusammengefuehrtAkkordeVonWhich', { which: which(!firstIsHarp), which2: which(firstIsHarp) })];
  if (!countMarks(harp.chordpro).harp) notes[0] = t('paste.keineHarpTabsGefunden');
  else if (!countMarks(chords.chordpro).chords) notes[0] = t('paste.keineAkkordeGefundenNur');
  if (r.filled.length) notes.push(t('paste.nachDemSchemaErgaenzt', { x: r.filled.join(', ') }));
  if (first.length > 1 || second.length > 1) notes.push(t('paste.nurDasJeweilsErste'));
  mergeNote = notes.join(' · ');
  return [{ chordpro: r.chordpro, title: meta.title || '', artist: (meta.artist || []).join(', ') }];
}

/** Eingefügter Text -> Lieder (Titel/Interpret aus den Feldern gelten nur bei einem Lied). */
function pastedSongs() {
  const override = { title: $('#imp-title').value.trim(), artist: $('#imp-artist').value.trim() };
  mergeNote = '';
  if (!mergeBox.hidden && $('#imp-text2').value.trim()) return mergedSongs(override);
  return pastedToSongs($('#imp-text').value, override);
}

function showMerge(on) {
  mergeBox.hidden = !on;
  $('#imp-merge-add').hidden = on;
  if (!on) $('#imp-text2').value = '';
  renderPreview();
  if (on) $('#imp-text2').focus();
}
$('#imp-merge-add').onclick = () => showMerge(true);
$('#imp-merge-remove').onclick = () => showMerge(false);

function infoText(songs) {
  const n = songs.length;
  if (!n) return '';
  if (n > 1) return t('paste.nLiederErkanntX', { n, x: songs.map((s) => s.title || t('list.untitled')).join(', ') });
  const [s] = songs;
  return t('paste.1LiedX', { x: s.title ? `: ${s.title}${s.artist ? ' – ' + s.artist : ''}` : t('paste.titelUntenEintragenOder') });
}

function renderPreview() {
  const songs = pastedSongs();
  const n = songs.length;
  const merging = !mergeBox.hidden;
  $('#imp-ok').disabled = !n;
  $('#imp-ok').textContent = n > 1 ? t('paste.nLiederAnlegen', { n }) : t('import.alsNeuesLiedAnlegen');
  // Erkanntes als Platzhalter zeigen; bei mehreren Liedern gelten die Felder nicht
  const auto = n === 1 ? (merging ? songs[0] : pastedToSongs($('#imp-text').value)[0]) : null;
  for (const [id, key] of [['#imp-title', 'title'], ['#imp-artist', 'artist']]) {
    $(id).disabled = n > 1;
    $(id).placeholder = n > 1 ? t('paste.ausDemText') : auto?.[key] ? t('paste.erkanntX', { x: auto[key] }) : '';
  }
  // schon vorhandene Lieder gleich hier anzeigen (gefragt wird beim Anlegen)
  const dups = countDuplicates(existing, songs);
  const info = $('#imp-info');
  info.textContent = infoText(songs) + (dups ? (n === 1 ? t('paste.gibtEsSchonIm') : t('paste.dupsDavonGibtEs', { dups })) : '') +
    (mergeNote ? `
${mergeNote}` : '');
  info.classList.toggle('warn', dups > 0);
  if (!n) {
    preview.replaceChildren(el('p', { className: 'empty', textContent: t('paste.linksTextEinfuegenHier') }));
    return;
  }
  preview.replaceChildren(...songs.flatMap((s, i) => [...(i ? [el('hr')] : []), renderSong(parseChordPro(s.chordpro))]));
}

let timer;
dialog.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(renderPreview, 120);
});

/** Einfügen-Dialog öffnen, optional mit Text. */
export async function openImport(text = '') {
  existing = await repo.list();
  $('#imp-title').value = '';
  $('#imp-artist').value = '';
  $('#imp-text').value = text;
  $('#imp-text2').value = '';
  mergeBox.hidden = true;
  $('#imp-merge-add').hidden = false;
  applySettings(preview, loadSettings());
  renderPreview();
  dialog.showModal();
  $('#imp-text').focus();
  if (text) $('#imp-ok').focus();
}
$('#btn-import').onclick = () => openImport();

// Strg+V irgendwo in der App (außerhalb von Eingabefeldern): Einfügen-Dialog mit dem Text
document.addEventListener('paste', (e) => {
  if (isTyping(document.activeElement) || anyDialogOpen()) return;
  const text = e.clipboardData?.getData('text/plain') || '';
  if (!text.trim()) return; // Bilder: siehe scan-import.js
  e.preventDefault();
  openImport(text);
});

dialog.addEventListener('close', async () => {
  if (dialog.returnValue !== 'ok') return;
  const songs = pastedSongs();
  if (!songs.length) return;
  const r = await addSongs(songs.map((s) => ({ chordpro: s.chordpro })));
  if (!r) return;
  if (songs.length === 1 && r.firstId) {
    setView('editor');
    toast(r.replaced ? t('paste.vorhandenesLiedErsetztBitte') : t('paste.umgewandeltBitteImEditor'));
  } else toast(r.message || t('paste.nichtsAngelegt'));
});

// ---------- Lesezeichen „Ins Liederbuch“ (Ultimate Guitar) ----------
// Das Lesezeichen öffnet die App mit #ug=… in der Adresse: Einfügen-Dialog vorausfüllen.
// Angelegt wird erst, wenn man im Dialog bestätigt.

async function takeUgFromHash() {
  const fromLink = ugHashFromLink(location.href);
  if (fromLink) return takeUgLink(location.href);
  if (!location.hash.startsWith('#ug=')) return;
  const data = readUgHash(location.hash);
  history.replaceState(null, '', location.pathname + location.search); // Daten nicht in der Adresse lassen
  await showUgData(data);
}

let lastLink = '';
/**
 * Installierte App, über das Lesezeichen (web+liederbuch:) geöffnet: beim Start aus der eigenen Adresse,
 * bei schon offenem Fenster über launchQueue (ui/files.js). Derselbe Link zweimal (Start meldet beides) zählt einmal.
 * @param {string} href
 */
export async function takeUgLink(href) {
  const hash = ugHashFromLink(href);
  if (!hash) return;
  if (new URL(location.href).searchParams.has('link')) history.replaceState(null, '', location.pathname);
  if (hash === lastLink) return;
  lastLink = hash;
  await showUgData(readUgHash(hash));
}

async function showUgData(data) {
  if (!data) {
    toast(t('paste.dieDatenVomLesezeichen'));
    return;
  }
  await services.started;
  const text = ugDataToText(data);
  for (const d of $$('dialog[open]')) if (d !== dialog) d.close('cancel');
  if (dialog.open) {
    $('#imp-text').value = text;
    renderPreview();
  } else openImport(text);
  window.focus();
}
addEventListener('hashchange', takeUgFromHash);
/** Beim Start: kam die App über das Lesezeichen? */
export const checkBookmarkHash = takeUgFromHash;

const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');
const platform = detectPlatform({
  userAgent: navigator.userAgent,
  maxTouchPoints: navigator.maxTouchPoints,
  displayStandalone: matchMedia?.('(display-mode: standalone)').matches,
});
// Am PC merken, dass die App installiert ist – das Lesezeichen wird meist im Browser-Tab angelegt
if (platform.os === 'desktop' && platform.installed) prefs.set('appInstalled', true);
addEventListener('appinstalled', () => platform.os === 'desktop' && prefs.set('appInstalled', true));
// Installierte App öffnen können nur Chrome und Edge am PC
const canOpenApp = () => platform.os === 'desktop' && (platform.browser === 'chrome' || platform.browser === 'edge');
const wantsApp = () => canOpenApp() && $('#ugm-app').checked;
function updateBookmarkLink() {
  $('#ugm-link').href = bookmarkletHref(appUrl(), { installedApp: wantsApp() });
  $('#ugm-target').textContent = wantsApp() ? t('paste.dieInstallierteAppBeim') : appUrl();
}
$('#ugm-app').onchange = updateBookmarkLink;
function openBookmarkDialog() {
  $('#ugm-app-opt').hidden = !canOpenApp();
  $('#ugm-app').checked = prefs.get('appInstalled');
  updateBookmarkLink();
  $('#ugm-local').hidden = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  $('#ug-bookmark-dialog').showModal();
}
$('#imp-bookmark').onclick = () => {
  dialog.close('cancel');
  openBookmarkDialog();
};
// Ein Klick hier in der App würde nichts finden: Hinweis statt Ausführen
$('#ugm-link').addEventListener('click', (e) => {
  e.preventDefault();
  toast(t('paste.inDieLesezeichenleisteZiehen'));
});
$('#ugm-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(bookmarkletHref(appUrl()));
    toast(t('paste.codeKopiertJetztAls'));
  } catch {
    toast(t('paste.kopierenNichtMoeglichBitte'));
  }
};
closeOnBackdrop('#ug-bookmark-dialog');
