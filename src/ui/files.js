// Dateien öffnen (Sicherung als ZIP oder JSON, ChordPro- und Textdateien) und Sichern als ZIP.
// Dateien kommen aus dem Dateidialog, per Ziehen & Ablegen oder per „Öffnen mit Liederbuch“.

import { t } from '../i18n/index.js';
import { backupFiles, backupJson, applyZipEdits } from '../formats/backup.js';
import { fileToSong } from '../formats/chordpro-files.js';
import { parseImportFile } from '../formats/file-import.js';
import { createZip, readZip, isZip } from '../formats/zip.js';
import { EXPORT_FORMAT, EXPORT_VERSION, deriveSummary } from '../storage/repository.js';
import { slimSetlist } from '../storage/setlists.js';
import { myBook } from '../books.js';
import { book, readOnly, repo, sets, state, services } from './app-state.js';
import { $, el, download, toast } from './dom.js';
import { addSongs } from './add-songs.js';
import { takeUgLink } from './paste.js';
import { importScans, isScanFile } from './scan-import.js';
import { flushSave, openSong } from './song.js';
import { openRestoreFile } from './restore-file.js';
import { isSyncFile } from '../formats/sync-file.js';
import { prefs } from '../prefs.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Sicherung (JSON) übernehmen: Lieder, Papierkorb, Setlisten. */
async function importBackup(name, data) {
  // Erst den Stand aus der Cloud holen: Was dort gelöscht wurde, gilt dann auch hier als gelöscht –
  // und die Sicherung holt es als bewusste Wiederherstellung zurück (importData), statt beim nächsten
  // Abgleich wieder zu verschwinden.
  await services.sync?.engine?.sync().catch(() => {});
  const r = await repo.importData(data);
  const nSets = await sets.importRecords(data.setlists);
  const parts = [t('abo.addedNeu', { added: r.added }), t('files.updatedAktualisiert', { updated: r.updated }), t('files.skippedUebersprungen', { skipped: r.skipped })];
  if (r.trash) parts.push(t('files.trashImPapierkorb', { trash: r.trash }));
  if (nSets) parts.push(t('list.count.sets', { count: nSets }));
  return `${name}: ${parts.join(', ')}`;
}

/** Aktueller Stand des Liederbuchs wie in der Sicherung (Lieder + Setlisten). */
async function bookData() {
  const data = await repo.exportData();
  data.setlists = (await sets.allRecords()).filter((s) => !s.deletedAt).map(slimSetlist);
  return data;
}

/**
 * ZIP öffnen: erst die JSON-Sicherung (falls vorhanden), dann die .cho-/.txt-Dateien abgleichen –
 * mit der JSON bzw. ohne sie mit dem aktuellen Liederbuch. Von Hand geänderte Dateien gewinnen,
 * neue werden angelegt, nichts wird gelöscht.
 * @returns {{message: string, report: {edited: string[], added: string[], setlists: string[]}}}
 */
async function importZip(name, entries) {
  const json = backupJson(entries);
  const parts = [];
  if (json) parts.push(await importBackup(name, json));
  const now = await bookData(); // nach dem Übernehmen der JSON
  const edits = applyZipEdits(entries, json || now, new Date().toISOString(), now);
  // für den Bericht: welche Lieder und Setlisten geändert bzw. neu sind
  const known = new Set(now.songs.map((x) => x.id));
  const label = (cp) => {
    const sum = deriveSummary(cp);
    return `${sum.title || t('list.untitled')}${sum.artist ? ' – ' + sum.artist : ''}`;
  };
  const report = {
    edited: edits.songs.filter((x) => known.has(x.id)).map((x) => label(x.chordpro)),
    added: edits.songs.filter((x) => !known.has(x.id)).map((x) => label(x.chordpro)),
    setlists: edits.setlists.map((x) => x.name || t('setlist-ui.setliste')),
  };
  if (edits.songs.length) await repo.importData({ format: EXPORT_FORMAT, version: EXPORT_VERSION, songs: edits.songs });
  if (edits.setlists.length) await sets.importRecords(edits.setlists);
  const what = [];
  if (edits.edited) what.push(t('files.pluralAusGeaendertenCho', { plural: t('list.count.songs', { count: edits.edited }) }));
  if (edits.added) what.push(t('files.addedNeueXAus', { added: edits.added, x: edits.added === 1 ? t('files.sLied') : t('files.lieder') }));
  if (edits.setlistsChanged) what.push(t('files.tAusTxtDateien', { t: t('list.count.sets', { count: edits.setlistsChanged }) }));
  if (what.length) parts.push(json ? t('files.ausserdemX', { x: what.join(', ') }) : `${name}: ${what.join(', ')}`);
  else if (!json) parts.push(t('files.nameKeineAenderungen', { name }));
  return { message: parts.join(' · '), report };
}

const emptyReport = () => ({ edited: [], added: [], setlists: [] });
const reportSize = (r) => r.edited.length + r.added.length + r.setlists.length;

/** Nach dem Öffnen einer ZIP: was aus den Dateien übernommen wurde. */
function showImportReport(summary, report) {
  $('#report-summary').textContent = summary;
  const body = $('#report-body');
  body.replaceChildren();
  const groups = [[t('files.geaendertVonHandBearbeitete'), report.edited], [t('files.neuAngelegt'), report.added], [t('list.tab.sets'), report.setlists]];
  for (const [title, items] of groups) {
    if (!items.length) continue;
    body.append(
      el('h3', { textContent: `${title}: ${items.length}` }),
      el('ul', { className: 'report-list' }, ...items.map((tv) => el('li', { textContent: tv }))),
    );
  }
  $('#report-dialog').showModal();
}

/** Importiert Dateien (Sicherung, ZIP, ChordPro, Text; Bilder und PDFs über den Einfügen-Dialog). */
export async function importFiles(files) {
  if (readOnly) {
    toast(book.all ? t('files.alleLiederbuecherIstNur', { name: myBook().name })
      : t('files.einAbonniertesLiederbuchIst', { name: myBook().name }));
    return;
  }
  await flushSave();
  // Bilder und PDFs: Text erkennen, dann im Einfügen-Dialog prüfen (eigener Ablauf)
  const scans = files.filter(isScanFile);
  files = files.filter((f) => !isScanFile(f));
  if (!files.length) return importScans(scans);
  const songFiles = []; // einzelne Lieder aus ChordPro-/Textdateien – zusammen auf Doppel prüfen
  const messages = [];
  const report = emptyReport();
  let syncFile = null; // Abgleich-Datei (z. B. ältere Version aus Drive): Auswahl zum Zurückholen
  for (const file of files) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (isZip(bytes)) {
        const r = await importZip(file.name, await readZip(bytes));
        messages.push(r.message);
        for (const k of Object.keys(report)) report[k].push(...r.report[k]);
        continue;
      }
      const parsed = parseImportFile(file.name, new TextDecoder().decode(bytes));
      if (parsed.kind === 'backup' && isSyncFile(parsed.data)) syncFile = { name: file.name, data: parsed.data };
      else if (parsed.kind === 'backup') messages.push(await importBackup(file.name, parsed.data));
      // {transpose}, {x_notiz} … werden zu Einstellungen des Liedes
      else for (const cp of parsed.songs) songFiles.push(fileToSong(cp));
    } catch (err) {
      messages.push(`${file.name}: ${err.message}`);
    }
  }
  if (syncFile) {
    try {
      await openRestoreFile(syncFile.name, syncFile.data);
      if (files.length === 1) return;
    } catch (err) {
      messages.push(`${syncFile.name}: ${err.message}`);
    }
  }
  const added = songFiles.length ? await addSongs(songFiles) : null; // öffnet das erste neue Lied
  if (added?.message) messages.unshift(added.message);
  if (!added?.firstId) {
    // geöffnetes Lied neu laden – es kann durch die Sicherung geändert oder gelöscht worden sein
    const id = state.current && (await repo.get(state.current.id)) ? state.current.id : (await repo.list())[0]?.id;
    await openSong(id);
  }
  if (reportSize(report)) showImportReport(messages.join(' · '), report);
  else toast(messages.join(' · ') || t('files.nichtsImportiert'));
  if (scans.length) await importScans(scans);
}

// Dateidialog
/** Dateiauswahl zum Öffnen von Liedern oder Sicherungen. */
export const chooseFiles = () => $('#file-input').click();
$('#btn-open').onclick = chooseFiles;
$('#file-input').onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  await importFiles(files);
};

// Ziehen & Ablegen
const drop = $('#drop-zone');
let dragDepth = 0;
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', (e) => {
  if (!hasFiles(e)) return;
  dragDepth++;
  drop.hidden = false;
});
addEventListener('dragleave', (e) => {
  if (!hasFiles(e)) return;
  if (--dragDepth <= 0) {
    dragDepth = 0;
    drop.hidden = true;
  }
});
addEventListener('dragover', (e) => hasFiles(e) && e.preventDefault());
addEventListener('drop', async (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  drop.hidden = true;
  await importFiles([...e.dataTransfer.files]);
});

// Installierte App (Desktop-Chrome/Edge): Dateien per "Öffnen mit Liederbuch" und das Lesezeichen
// „Ins Liederbuch“ (web+liederbuch:) – bei schon offenem Fenster kommen beide hier an
if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (params) => {
    if (params.targetURL) takeUgLink(params.targetURL);
    if (!params.files?.length) return;
    await services.started;
    await importFiles(await Promise.all(params.files.map((h) => h.getFile())));
  });
}

/** Sichern: eine ZIP-Datei mit lesbaren ChordPro-Dateien, Setlisten und vollständiger JSON. */
export async function saveBackup() {
  if (book.all) {
    toast(t('files.gesichertWirdJedesLiederbuch'));
    return;
  }
  await flushSave();
  const data = await bookData();
  download(t('files.liederbuchXZip', { x: new Date().toISOString().slice(0, 10) }), new Blob([createZip(backupFiles(data))], { type: 'application/zip' }));
  prefs.setIn('backupAt', book.id, new Date().toISOString()); // für die Erinnerung (core/backup-reminder.js)
  const n = data.setlists.length;
  toast(t('files.tXGesichert', { t: t('list.count.songs', { count: data.songs.length }), x: n ? t('files.undPlural', { plural: t('list.count.sets', { count: n }) }) : '' }));
}
$('#btn-export').onclick = saveBackup;
