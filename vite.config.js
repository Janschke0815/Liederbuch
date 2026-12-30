// Vite: Entwicklungsserver (npm run dev) und Bauen für die Veröffentlichung (npm run build → dist/).
// Dateien in public/ (Icons, Manifest, Service Worker) werden unverändert übernommen.
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const fromModules = (rel) => readFileSync(new URL(`./node_modules/${rel}`, import.meta.url));

/**
 * Bausteine, die erst bei Bedarf geladen werden (import(): Noten mit abcjs, QR-Code), in
 * lazy-files.json auflisten. Die App meldet sie dem Service Worker, damit sie schon nach dem ersten
 * Besuch offline da sind – auch wenn sie noch nie gebraucht wurden (siehe src/pwa.js).
 */
const listLazyFiles = () => ({
  name: 'liederbuch-lazy-files',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = new Set();
    const add = (name) => {
      const chunk = bundle[name];
      if (!chunk || files.has(name)) return;
      files.add(name);
      if (chunk.type === 'chunk') [...chunk.imports, ...(chunk.viteMetadata?.importedCss || [])].forEach(add);
    };
    for (const [name, chunk] of Object.entries(bundle)) if (chunk.type === 'chunk' && chunk.isDynamicEntry) add(name);
    this.emitFile({ type: 'asset', fileName: 'lazy-files.json', source: JSON.stringify([...files].sort(), null, 1) });
  },
});

/**
 * Texterkennung (Tesseract) aus der eigenen Adresse statt von einem fremden Server: Worker, Kern
 * (WebAssembly, drei Fassungen – der Browser lädt nur eine) und Sprachdaten Deutsch/Englisch unter
 * ocr/. Erst beim ersten Bild geladen (gut 8 MB), dann vom Service Worker für offline gemerkt.
 */
const OCR_FILES = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'deu.traineddata.gz': '@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz',
  'eng.traineddata.gz': '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
};
const ocrFiles = () => ({
  name: 'liederbuch-ocr-files',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const m = /^\/ocr\/([^?#]+)/.exec(req.url || '');
      const rel = m && OCR_FILES[m[1]];
      if (!rel) return next();
      res.setHeader('Content-Type', m[1].endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      res.end(fromModules(rel));
    });
  },
  generateBundle() {
    for (const [name, rel] of Object.entries(OCR_FILES)) {
      this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: fromModules(rel) });
    }
  },
});

export default defineConfig({
  plugins: [listLazyFiles(), ocrFiles()],
  // relative Pfade: dist/ läuft so unter jeder Adresse (GitHub Pages /Liederbuch/, NAS, eigener Server)
  base: './',
  // Evolu (Konto) startet eigene Worker und lädt SQLite als WebAssembly – beides verträgt kein Vorbündeln
  optimizeDeps: { exclude: ['@evolu/web', '@evolu/common', '@evolu/sqlite-wasm'], include: ['@evolu/common > kysely'] },
  worker: { format: 'es' },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  // abcjs (Noten) ist gut 500 kB groß, wird aber nur bei Bedarf geladen – keine Warnung dafür
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 600 },
});
