// Lied aus Bild oder PDF: Text lesen, zu „Akkorde über dem Text“ setzen und im Einfügen-Dialog
// zeigen – dort prüft und korrigiert man, bevor das Lied angelegt wird.
//   - PDF mit Text (z. B. ausgedruckt aus Ultimate Guitar oder Word): Text direkt aus dem PDF (pdf.js)
//   - Foto, Scan, Bildschirmfoto und PDF ohne Text (eingescannt): Texterkennung (Tesseract)
// Alles läuft auf dem Gerät; Bild und Text gehen nicht ins Netz. Beide Bibliotheken werden erst beim
// ersten Gebrauch geladen (Tesseract aus ocr/, siehe vite.config.js).

import { lineDarkness, readStaff, toAbc } from '../formats/omr.js';
import { bandChords, chordBand, findStaves, fixSpaceGlyphs, groupLines, layoutPages, splitTitleLine, splitWords } from '../formats/page-layout.js';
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
  show(`${file.name}: PDF wird gelesen …`);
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
      lines.push(await ocr(await pdfPageImage(page), `${file.name}, Seite ${i + 1} von ${pages.length}`));
    }
    return pagesToText(lines);
  } finally {
    task.destroy();
  }
}

/**
 * Erkannte Seiten -> Text; bei Notenblättern die erkannte Melodie als Notenabschnitt (ABC) dahinter.
 */
function pagesToText(pages) {
  const text = layoutPages(pages);
  const staves = pages.flatMap((p) => p.melody || []).filter((m) => m.symbols.some((x) => x.kind === 'note'));
  if (!staves.length) return text;
  const first = staves.flatMap((m) => m.chords)[0]?.text || '';
  const abc = toAbc(staves, { minor: /^[a-h]|^[A-H][#b]?m(?!aj)/.test(first) });
  return `${text}

{start_of_abc: label="Melodie (erkannt, bitte prüfen)"}
${abc}
{end_of_abc}`;
}

// ---------- Texterkennung ----------

const OCR_STEPS = {
  'loading tesseract core': 'Texterkennung wird geladen',
  'initializing tesseract': 'Texterkennung startet',
  'loading language traineddata': 'Sprachdaten werden geladen',
  'initializing api': 'Texterkennung startet',
  'recognizing text': 'Text wird erkannt',
};

/** Texterkennung starten; liefert eine Funktion Bild -> Zeilen und eine zum Beenden. */
async function startOcr() {
  show('Texterkennung wird geladen … (beim ersten Mal gut 8 MB, danach offline)');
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
    show(`${name}: Text wird erkannt …`, 0);
    const canvas = await toCanvas(image);
    const { systems, melody } = await readSheet(canvas, read);
    const lines = ocrLines(await read(canvas, '4'));
    return systems.length ? { lines, systems, melody } : lines;
  };
  return { recognize, stop: () => worker.terminate() };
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

/**
 * Notenblatt: Notensysteme suchen, die Akkorde darüber Streifen für Streifen lesen (einzeln stehende
 * Buchstaben übersieht die Erkennung der ganzen Seite) und die Melodie erkennen (formats/omr.js).
 * Ohne Notensysteme: leer.
 */
async function readSheet(canvas, read) {
  const W = canvas.width;
  const H = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const mask = { width: W, height: H, data: new Uint8Array(W * H) };
  for (let i = 0; i < W * H; i++) mask.data[i] = px[i * 4] < 160 ? 1 : 0;
  const isDark = (x, y) => mask.data[y * W + x] === 1;
  const dark = [];
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let x = 0; x < W; x++) n += mask.data[y * W + x];
    dark.push(n / W);
  }
  const staves = findStaves(dark, lineDarkness(mask));
  if (!staves.length) return { systems: [], melody: [] };
  const systems = [];
  const melody = [];
  for (const st of staves) {
    const y = Math.round(st.top);
    let left = 0;
    while (left < W && !isDark(left, y)) left++;
    let right = W - 1;
    while (right > left && !isDark(right, y)) right--;
    const staff = { ...st, left };
    const { y0, y1 } = chordBand(staff);
    const words = [];
    // einfach und doppelt groß: jede Größe findet Akkorde, die die andere übersieht
    for (const k of [1, 2]) {
      const band = document.createElement('canvas');
      band.width = W * k;
      band.height = (y1 - y0) * k;
      band.getContext('2d').drawImage(canvas, 0, y0, W, y1 - y0, 0, 0, W * k, (y1 - y0) * k);
      for (const line of ocrLines(await read(band, '6'), 0)) {
        for (const w of line) words.push({ ...w, x0: w.x0 / k, x1: w.x1 / k, y0: y0 + w.y0 / k, y1: y0 + w.y1 / k });
      }
    }
    const chords = bandChords(words, staff);
    systems.push({ staff, chords });
    const { symbols, key } = readStaff(mask, staff, right);
    melody.push({ symbols, key, chords: chords.map((c) => ({ text: c.text, x: c.x0 })) });
  }
  return { systems, melody };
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
          : pagesToText([await (await getOcr()).recognize(file, file.name)]);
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
  if (failed.length) toast(`Kein Text gefunden in ${failed.join(', ')}`);
  if (texts.length) {
    await openImport(texts.join('\n\n---\n\n'));
    toast('Bitte prüfen: Erkannter Text kann Fehler enthalten, vor allem bei Fotos');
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

// Im Einfügen-Dialog: „Aus Bild oder PDF …“ (am Handy auch direkt mit der Kamera)
$('#imp-scan').onclick = () => $('#scan-input').click();
$('#scan-input').onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  $('#import-dialog').close('cancel');
  await importScans(files);
};
