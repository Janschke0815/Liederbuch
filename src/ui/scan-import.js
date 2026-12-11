// Lied aus Bild oder PDF: Text lesen, zu „Akkorde über dem Text“ setzen und im Einfügen-Dialog
// zeigen – dort prüft und korrigiert man, bevor das Lied angelegt wird.
//   - PDF mit Text (z. B. ausgedruckt aus Ultimate Guitar oder Word): Text direkt aus dem PDF (pdf.js)
//   - Foto, Scan, Bildschirmfoto und PDF ohne Text (eingescannt): Texterkennung (Tesseract)
// Alles läuft auf dem Gerät; Bild und Text gehen nicht ins Netz. Beide Bibliotheken werden erst beim
// ersten Gebrauch geladen (Tesseract aus ocr/, siehe vite.config.js).

import { t } from '../i18n/index.js';
import { binarize, findStaffPaths, groupStaves, readStaff, toAbc, topAt } from '../formats/omr.js';
import { bandChords, chordBand, fixSpaceGlyphs, groupLines, layoutPages, splitTitleLine, splitWords } from '../formats/page-layout.js';
import { reviewSheet } from './omr-review.js';
import { $, anyDialogOpen, closeOnBackdrop, isTyping, toast } from './dom.js';
import { openImport } from './paste.js';

const dialog = $('#scan-dialog');
const status = $('#scan-status');
const bar = $('#scan-progress');
let cancelled = false;
let running = null; // laufende Texterkennung, zum Abbrechen

class Cancelled extends Error {}

/** Ist die Datei ein PDF oder ein Bild? */
export function isScanFile(file) {
  return /^(application\/pdf|image\/)/.test(file.type) || /\.(pdf|png|jpe?g|webp|gif|bmp|heic)$/i.test(file.name);
}
const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

function show(text, value = null) {
  if (cancelled) throw new Cancelled();
  status.textContent = text;
  if (value === null) bar.removeAttribute('value');
  else bar.value = value;
}

// ---------- PDF ----------

async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

// Breite eines Textes in einer Schrift (für die Lage der Buchstaben in einem PDF-Textstück)
const ctx = document.createElement('canvas').getContext('2d');
const measurer = (fontFamily) => (text) => {
  ctx.font = `100px ${fontFamily || 'sans-serif'}`;
  return ctx.measureText(text).width;
};

/** Wörter einer PDF-Seite mit Lage (y nach unten). */
async function pdfPageWords(page) {
  const { height } = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const boxes = content.items.flatMap((item) => {
    if (!item.str?.trim()) return [];
    const [a, b, , , x, y] = item.transform;
    const size = item.height || Math.hypot(a, b) || 10;
    // Grundlinie y -> Kasten von Oberlänge bis Unterlänge
    return [{ text: item.str, font: item.fontName, x0: x, x1: x + item.width, y0: height - y - size * 0.8, y1: height - y + size * 0.2 }];
  });
  return fixSpaceGlyphs(boxes).flatMap((box) => splitWords(box, measurer(content.styles[box.font]?.fontFamily)));
}

/** PDF-Seite als Bild (für eingescannte PDFs ohne Text). */
async function pdfPageImage(page) {
  const viewport = page.getViewport({ scale: 2.5 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
  return canvas;
}

async function readPdf(file, ocr) {
  show(t('scan-import.namePdfWirdGelesen', { name: file.name }));
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) pages.push(await doc.getPage(n));
    const words = await Promise.all(pages.map(pdfPageWords));
    // Hat das PDF kaum Text, ist es eingescannt: Seiten als Bild erkennen
    if (words.flat().reduce((s, w) => s + w.text.length, 0) >= 20) return layoutPages(words.map(groupLines));
    const lines = [];
    for (const [i, page] of pages.entries()) {
      lines.push(await ocr(await pdfPageImage(page), t('scan-import.nameSeiteXVon', { name: file.name, x: i + 1, length: pages.length })));
    }
    return await pagesToText(lines, file.name);
  } finally {
    task.destroy();
  }
}

/**
 * Erkannte Seiten -> Text. Bei Notenblättern zuerst „Noten prüfen“ zeigen; die gewählte Melodie kommt
 * als Notenabschnitt (ABC) hinter den Text.
 */
async function pagesToText(pages, name = '') {
  const text = layoutPages(pages);
  const sheets = pages.filter((p) => p.sheet?.staves.some((st) => st.symbols?.some((x) => x.kind === 'note')));
  const melody = [];
  let minor = false;
  for (const [i, p] of sheets.entries()) {
    const first = p.sheet.staves.flatMap((st) => st.chords || [])[0]?.text || '';
    minor ||= /^[a-h]|^[A-H][#b]?m(?!aj)/.test(first);
    const label = [name, sheets.length > 1 ? t('scan-import.seiteXVonLength', { x: i + 1, length: sheets.length }) : ''].filter(Boolean).join(' · ');
    // Fortschritt ausblenden, solange geprüft wird (danach geht es ggf. mit der nächsten Datei weiter)
    if (dialog.open) dialog.close('done');
    const chosen = await reviewSheet(p.sheet, { minor, label });
    dialog.returnValue = '';
    dialog.showModal();
    if (chosen) melody.push(...chosen);
  }
  if (!melody.length) return text;
  const abc = toAbc(melody, { minor });
  return `${text}

{start_of_abc: label="${t('core.abc-import.melodie')}"}
${abc}
{end_of_abc}`;
}

// ---------- Texterkennung ----------

const OCR_STEPS = {
  'loading tesseract core': t('scan-import.texterkennungWirdGeladen'),
  'initializing tesseract': t('scan-import.texterkennungStartet'),
  'loading language traineddata': t('scan-import.sprachdatenWerdenGeladen'),
  'initializing api': t('scan-import.texterkennungStartet'),
  'recognizing text': t('scan-import.textWirdErkannt'),
};

/** Texterkennung starten; liefert eine Funktion Bild -> Zeilen und eine zum Beenden. */
async function startOcr() {
  show(t('scan-import.texterkennungWirdGeladenBeim'));
  const { createWorker } = await import('tesseract.js');
  const base = new URL('ocr/', document.baseURI).href;
  let label = '';
  const worker = await createWorker(['deu', 'eng'], 1, {
    workerPath: base + 'worker.min.js',
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    logger: (m) => {
      if (cancelled) return;
      const step = OCR_STEPS[m.status];
      if (!step) return;
      status.textContent = `${label ? label + ': ' : ''}${step} …`;
      bar.value = m.progress ?? 0;
    },
  });
  running = worker;
  // eine Spalte Text, Zeilen unterschiedlicher Größe – passt zu Akkord- und Textzeilen
  await worker.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
  const read = async (image, mode) => {
    await worker.setParameters({ tessedit_pageseg_mode: mode });
    const { data } = await worker.recognize(image, {}, { blocks: true });
    if (cancelled) throw new Cancelled();
    return data;
  };
  const recognize = async (image, name) => {
    label = name;
    show(t('scan-import.nameTextWirdErkannt', { name }), 0);
    const sheet = await readSheet(await toCanvas(image), read);
    const lines = ocrLines(await read(sheet.canvas, '4'));
    attachLyrics(sheet, lines);
    return sheet.systems.length ? { lines, systems: sheet.systems, sheet } : lines;
  };
  return { recognize, stop: () => worker.terminate() };
}

/**
 * Liedtext unter jeder Notenzeile merken (für die Liedtextzeile in den Noten): Textzeilen zwischen der
 * Notenzeile und dem Akkordstreifen der nächsten, dicht untereinander (Strophen).
 */
function attachLyrics(sheet, lines) {
  const mid = (l) => l.reduce((a, w) => a + (w.y0 + w.y1) / 2, 0) / l.length;
  sheet.staves.forEach((st, i) => {
    const next = sheet.staves[i + 1];
    const end = next ? chordBand(next).y0 : Infinity;
    const below = lines
      .filter((l) => mid(l) > st.bottom + st.s * 0.8 && mid(l) < end && mid(l) < st.bottom + st.s * 9)
      .filter((l) => l.filter((w) => /\p{L}/u.test(w.text)).length >= 2) // Textzeile, kein Zeichenmüll
      .sort((a, b) => mid(a) - mid(b));
    const verses = [];
    for (const l of below) {
      if (verses.length && mid(l) - mid(verses.at(-1)) > st.s * 3) break; // Abstand: kein Liedtext mehr
      verses.push(l);
    }
    st.lyrics = verses.slice(0, 4);
  });
}

/** Bild (Datei oder Canvas) als Canvas. */
async function toCanvas(image) {
  if (image instanceof HTMLCanvasElement) return image;
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

/** Maske (dunkel/hell) eines Canvas, angepasst an ungleichmäßiges Licht. */
function canvasMask(canvas) {
  const W = canvas.width;
  const H = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const gray = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) gray[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) | 0;
  return binarize(gray, W, H);
}

/** Canvas um den Faktor k vergrößern. */
function scaled(canvas, k) {
  const out = document.createElement('canvas');
  out.width = Math.round(canvas.width * k);
  out.height = Math.round(canvas.height * k);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  return out;
}

/**
 * Notenblatt: Notensysteme suchen (auch schräg oder gewölbt auf Fotos), mehrstimmige Systeme bündeln,
 * die Akkorde über jedem System Streifen für Streifen lesen (einzeln stehende Buchstaben übersieht die
 * Erkennung der ganzen Seite) und die Noten jeder Notenzeile erkennen (formats/omr.js).
 * Kleine Bilder (enger Linienabstand) werden vorher vergrößert.
 * @returns {Promise<{canvas: HTMLCanvasElement, systems: object[], staves: object[]}>}
 */
async function readSheet(canvas, read) {
  let mask = canvasMask(canvas);
  let staves = findStaffPaths(mask);
  if (!staves.length) return { canvas, systems: [], staves: [] };
  const s = [...staves.map((st) => st.s)].sort((a, b) => a - b)[Math.floor(staves.length / 2)];
  // Notenköpfe, Hälse und Fähnchen brauchen Platz: auf etwa 18 Punkte Linienabstand vergrößern
  if (s < 16) {
    canvas = scaled(canvas, Math.min(3, 18 / s));
    mask = canvasMask(canvas);
    staves = findStaffPaths(mask);
  }
  const groups = groupStaves(mask, staves);
  const H = canvas.height;
  const systems = [];
  for (const [gi, g] of groups.entries()) {
    const first = staves[g[0]];
    const last = staves[g[g.length - 1]];
    for (const i of g) staves[i].group = gi;
    const { y0, y1 } = chordBand(first);
    const words = [];
    // einfach und doppelt groß: jede Größe findet Akkorde, die die andere übersieht
    for (const k of [1, 2]) {
      const band = document.createElement('canvas');
      band.width = canvas.width * k;
      band.height = (y1 - y0) * k;
      band.getContext('2d').drawImage(canvas, 0, y0, canvas.width, y1 - y0, 0, 0, canvas.width * k, (y1 - y0) * k);
      for (const line of ocrLines(await read(band, '6'), 0)) {
        for (const w of line) words.push({ ...w, x0: w.x0 / k, x1: w.x1 / k, y0: y0 + w.y0 / k, y1: y0 + w.y1 / k });
      }
    }
    const chords = bandChords(words, first);
    // ein System für den Text: vom ersten bis zum letzten Notensystem der Gruppe
    systems.push({ staff: { ...first, bottom: last.bottom + (topAt(last, first.left) - last.top) }, chords });
    first.chords = chords.map((c) => ({ text: c.text, x: c.x0 }));
  }
  // Noten jeder Notenzeile; Melodie ist zunächst die oberste Zeile jeder Gruppe
  for (const [i, st] of staves.entries()) {
    const minY = i ? Math.round((staves[i - 1].bottom + st.top) / 2) : 0;
    const maxY = i + 1 < staves.length ? Math.round((st.bottom + staves[i + 1].top) / 2) : H - 1;
    Object.assign(st, readStaff(mask, { ...st, minY, maxY }, st.right));
    st.voice = groups[st.group].indexOf(i); // Stimme im mehrstimmigen Satz (0 = oberste)
    st.melody = st.voice === 0;
    st.chords ||= [];
  }
  // Schlüssel, Vorzeichen und Taktart stehen in allen Stimmen eines Systems übereinander: was in einer
  // Stimme vor dem Ende des Zeilenanfangs der obersten liegt, ist keine Note (z. B. Taktart-Ziffern)
  for (const g of groups) {
    const cut = staves[g[0]].headerEnd;
    for (const i of g) staves[i].symbols = staves[i].symbols.filter((x) => x.x > cut);
  }
  // Schlüssel und Vorzeichen sind auf einer Seite überall gleich breit: was eine Zeile nicht ganz erkannt
  // hat (zusammengelaufene Kreuze), ist trotzdem keine Note
  const widths = staves.map((st) => st.headerEnd - st.left).sort((a, b) => a - b);
  const usual = widths[Math.floor(widths.length / 2)] ?? 0;
  for (const st of staves) {
    const cut = st.left + usual + st.s * 0.3;
    st.symbols = st.symbols.filter((x) => x.x > cut || x.x > st.headerEnd + st.s * 3);
  }
  // Schlüssel je Stimme: in allen Systemen gleich – die Mehrheit gilt (einzelne Fehllesungen fallen weg)
  for (const v of new Set(staves.map((st) => st.voice))) {
    const same = staves.filter((st) => st.voice === v);
    const votes = {};
    for (const st of same) votes[st.clef] = (votes[st.clef] || 0) + 1;
    const clef = Object.entries(votes).sort((x, y) => y[1] - x[1])[0][0];
    for (const st of same) st.clef = clef;
  }
  return { canvas, systems, staves };
}

/** Ergebnis der Texterkennung -> Zeilen mit Wörtern (Tesseract kennt die Zeilen schon). */
function ocrLines(data, minConf = 15) {
  const lines = [];
  for (const block of data.blocks || []) {
    for (const para of block.paragraphs) {
      for (const line of para.lines) {
        const words = line.words
          .filter((w) => w.text.trim() && w.confidence > minConf)
          .map((w) => {
            const word = { text: w.text.trim(), conf: w.confidence, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 };
            // Lage der einzelnen Buchstaben, wenn die Erkennung sie liefert
            if (w.symbols?.length === word.text.length) word.edges = w.symbols.map((s) => s.bbox.x0);
            return word;
          })
        if (words.length) lines.push(words);
      }
    }
  }
  return lines.sort((a, b) => a[0].y0 - b[0].y0);
}

// ---------- Ablauf ----------

/**
 * Bilder und PDFs lesen und das Ergebnis im Einfügen-Dialog zeigen. Mehrere Dateien werden
 * mehrere Lieder (getrennt durch „---“).
 * @param {File[]} files
 */
export async function importScans(files) {
  cancelled = false;
  dialog.returnValue = '';
  bar.removeAttribute('value');
  dialog.showModal();
  let ocr = null;
  const getOcr = async () => (ocr ||= await startOcr());
  const texts = [];
  const failed = [];
  try {
    for (const file of files) {
      try {
        const text = isPdf(file)
          ? await readPdf(file, async (img, name) => (await getOcr()).recognize(img, name))
          : await pagesToText([await (await getOcr()).recognize(file, file.name)], file.name);
        if (text.trim()) texts.push(splitTitleLine(text));
        else failed.push(file.name);
      } catch (err) {
        if (err instanceof Cancelled) throw err;
        console.error(err);
        failed.push(file.name);
      }
    }
  } catch (err) {
    if (!(err instanceof Cancelled)) throw err;
    return;
  } finally {
    running = null;
    ocr?.stop();
    if (dialog.open) dialog.close('done');
  }
  if (failed.length) toast(t('scan-import.keinTextGefundenIn', { x: failed.join(', ') }));
  if (texts.length) {
    await openImport(texts.join('\n\n---\n\n'));
    toast(t('scan-import.bittePruefenErkannterText'));
  }
}

// Abbrechen, Esc oder Klick daneben: Texterkennung beenden
dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'done') return;
  cancelled = true;
  running?.terminate();
  running = null;
});
closeOnBackdrop('#scan-dialog');

// Bildschirmfoto o. ä. mit Strg+V irgendwo in der App (Text in der Zwischenablage: siehe paste.js)
document.addEventListener('paste', (e) => {
  if (isTyping(document.activeElement) || anyDialogOpen()) return;
  if (e.clipboardData?.getData('text/plain')?.trim()) return;
  const images = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (!images.length) return;
  e.preventDefault();
  importScans(images);
});

// „Foto oder PDF …“ im Einfügen-Dialog, im Menü ⋯ und in „So geht's los“ (am Handy auch direkt mit der Kamera)
$('#imp-scan').onclick = () => $('#scan-input').click();
$('#btn-scan').onclick = () => $('#scan-input').click();
$('#scan-input').onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  $('#import-dialog').close('cancel');
  await importScans(files);
};
