// Kopfangaben ({title:}, {capo:}, {time:} …) direkt im ChordPro-Text lesen und setzen.
// Für das Liedinfo-Formular: der Text bleibt die einzige Quelle der Wahrheit.

const NAMES = {
  title: ['title', 't'],
  artist: ['artist'],
  key: ['key'],
  capo: ['capo'],
  harp: ['harp'], // Harp-Tonart der Mundharmonika-Tabs, z. B. C – als {meta: harp C}, ältere Form {harp: C}
  time: ['time'],
  tempo: ['tempo'],
  duration: ['duration'], // Liedlänge, z. B. 3:20 – danach richtet sich das Scrollen im Spielmodus
  columns: ['columns', 'col'], // Spalten im Druck: 1 oder 2 (leer = wie Einstellung)
  number: [], // Liednummer – als {meta: number 34} (eigene Angaben nach ChordPro-Art)
  link: [], // Link zum Anhören, z. B. YouTube – {meta: link https://…}
  order: [], // Ablauf, z. B. „S1 R S2 R“ – {meta: order S1 R S2 R}
  year: ['year'], // Erscheinungsjahr, z. B. 1972 (ChordPro-Standard {year:})
  copyright: ['copyright'], // Urheberrecht, z. B. „© 1965 Musikverlag“ – steht klein unter dem Lied
};
// Diese Felder stehen als {meta: name wert} im Text
// capo_original: Capo, den das Lied hatte, bevor die Capo-Hilfe ihn verschoben hat (core/capo.js)
// harp: kein Standard-Befehl – geschrieben als {meta: harp C}, gelesen auch die ältere Form {harp: C} (NAMES)
const META_SUB = new Set(['number', 'link', 'order', 'capo_original', 'harp']);

// Reihenfolge, in der neue Angaben im Kopf einsortiert werden
const ORDER = ['title', 'subtitle', 'st', 't', 'number', 'artist', 'year', 'key', 'capo', 'capo_original', 'harp', 'time', 'tempo', 'duration', 'columns', 'col', 'order', 'link', 'copyright', 'tag'];

const directiveRe = (names) => new RegExp(String.raw`^\s*\{\s*(?:${names.join('|')})\s*(?::\s*([^}]*?))?\s*\}\s*$`, 'i');
const metaRe = (name) => new RegExp(String.raw`^\s*\{\s*meta\s*:\s*${name}(?:\s+([^}]*?))?\s*\}\s*$`, 'i');
/** {meta: name wert} oder ältere Form {name: wert} – der Wert steht immer in Gruppe 1. */
const metaOrOldRe = (name, old) => {
  const a = metaRe(name);
  const b = directiveRe(old);
  return { exec: (line) => a.exec(line) || b.exec(line), test: (line) => a.test(line) || b.test(line) };
};
/** Zeile einer Angabe erkennen: {name: wert} bzw. {meta: name wert}. */
const fieldRe = (field) => {
  if (!META_SUB.has(field)) return directiveRe(NAMES[field] || [field]);
  return NAMES[field]?.length ? metaOrOldRe(field, NAMES[field]) : metaRe(field);
};
/** Name einer Kopfzeile für die Reihenfolge (bei {meta: …} der Name dahinter). */
const lineName = (line) => {
  const m = /^\s*\{\s*meta\s*:\s*([a-z_]+)/i.exec(line);
  return (m ? m[1] : ANY_DIRECTIVE.exec(line)[1]).toLowerCase();
};
const ANY_DIRECTIVE = /^\s*\{\s*([a-z_]+)\s*(?::[^}]*)?\}\s*$/i;
const SECTION = /^\s*\{\s*(start_of_|end_of_|so[cvbtg]\b|eo[cvbtg]\b|chorus\b|new_page|np\b|comment|c\b|ci\b|cb\b)/i;

/** Wert einer Kopfangabe ('' wenn nicht vorhanden). */
export function getMeta(text, field) {
  const re = fieldRe(field);
  for (const line of String(text).split('\n')) {
    const m = re.exec(line);
    if (m) return (m[1] || '').trim();
  }
  return '';
}

/** Alle Formularfelder auf einmal. */
export function getAllMeta(text) {
  return Object.fromEntries(Object.keys(NAMES).map((f) => [f, getMeta(text, f)]));
}

/**
 * Setzt (oder entfernt bei leerem Wert) eine Kopfangabe. Vorhandene Zeile wird ersetzt,
 * sonst wird die Angabe im Kopf (vor dem ersten Abschnitt/Liedtext) passend einsortiert.
 */
export function setMeta(text, field, value) {
  const v = String(value ?? '').replace(/[{}\n]/g, '').trim();
  const lines = String(text).split('\n');
  const re = fieldRe(field);
  const name = META_SUB.has(field) ? field : (NAMES[field] || [field])[0];
  const line = META_SUB.has(field) ? `{meta: ${name} ${v}}` : `{${name}: ${v}}`;
  const idx = lines.findIndex((l) => re.test(l));
  if (idx >= 0) {
    if (v) lines[idx] = line;
    else lines.splice(idx, 1);
    return lines.join('\n');
  }
  if (!v) return text;

  // Kopf = führende Direktiven (ohne Abschnitte/Kommentare)
  let headEnd = 0;
  while (headEnd < lines.length && ANY_DIRECTIVE.test(lines[headEnd]) && !SECTION.test(lines[headEnd])) headEnd++;
  const rank = ORDER.indexOf(name);
  let insertAt = headEnd;
  for (let i = 0; i < headEnd; i++) {
    const r = ORDER.indexOf(lineName(lines[i]));
    if (r > rank) {
      insertAt = i;
      break;
    }
  }
  lines.splice(insertAt, 0, line);
  // Leerzeile zwischen Kopf und Lied, wenn der Kopf neu entsteht
  if (headEnd === 0 && lines[1] !== undefined && lines[1].trim() !== '') lines.splice(1, 0, '');
  return lines.join('\n');
}

const TAG_RE = /^\s*\{\s*tag\s*:\s*([^}]*?)\s*\}\s*$/i;

/** Alle {tag: …}-Angaben. */
export function getTags(text) {
  return String(text).split('\n').map((l) => TAG_RE.exec(l)?.[1]).filter(Boolean);
}

/** Ersetzt alle Tags; neue stehen im Kopf nach den übrigen Angaben. */
export function setTags(text, tags) {
  const clean = [...new Set(tags.map((t) => String(t).replace(/[{}\n]/g, '').trim()).filter(Boolean))];
  const lines = String(text).split('\n');
  const first = lines.findIndex((l) => TAG_RE.test(l));
  const rest = lines.filter((l) => !TAG_RE.test(l));
  if (first >= 0) {
    // an der Stelle der bisherigen Tags einsetzen
    const at = lines.slice(0, first).filter((l) => !TAG_RE.test(l)).length;
    rest.splice(at, 0, ...clean.map((t) => `{tag: ${t}}`));
    return rest.join('\n');
  }
  if (!clean.length) return text;
  let out = rest.join('\n');
  // erst einen Tag regulär einsortieren, die übrigen direkt dahinter
  out = setMeta(out, 'tag', clean[0]);
  const ls = out.split('\n');
  const i = ls.findIndex((l) => TAG_RE.test(l));
  ls.splice(i + 1, 0, ...clean.slice(1).map((t) => `{tag: ${t}}`));
  return ls.join('\n');
}
