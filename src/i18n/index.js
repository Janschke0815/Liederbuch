// Mehrsprachigkeit (Fahrplan 36): alle Texte der Oberfläche stehen in Sprachdateien – de.js ist die
// Vorlage, en.js, es.js, fr.js, it.js die Übersetzungen. Im Code: t('schlüssel', { platzhalter }), in index.html:
//   data-i18n="schlüssel"              Text des Elements (nur Elemente ohne Kind-Elemente)
//   data-i18n-html="schlüssel"         Text mit <b>, <code> … (nur eigene Texte aus den Sprachdateien)
//   data-i18n-title / -aria / -placeholder / -href   title, aria-label, placeholder, href
// Der Text in index.html ist nur Ersatz, falls ein Schlüssel fehlt – maßgeblich ist de.js.
//
// Platzhalter: {name}. Mehrzahl: statt eines Textes { one: '1 Lied', other: '{count} Lieder' } –
// gewählt wird nach params.count und den Regeln der Sprache (Intl.PluralRules; im Französischen ist 0 „one“).
//
// Welche Sprache: unter Einstellungen → App gewählt (prefs „lang“), sonst die erste passende Sprache des
// Browsers, sonst Englisch. Umschalten lädt die App neu (die meisten Texte entstehen beim Start).
// Nur Deutsch steckt fest im Programm (Vorlage und Ersatz für fehlende Schlüssel); jede andere Sprache wird
// beim Start nachgeladen (eigene Datei im Build, offline vorgehalten über lazy-files.json). So macht jede
// weitere Sprache die App nicht größer. Was die App in allen Sprachen kennen muss, steht in shared.js.
// Neue Sprache: Datei wie en.js anlegen, in LANGUAGE_NAMES, LOADERS und shared.js eintragen.
// Der Test tests/i18n.test.js meldet fehlende Übersetzungen und unbekannte Schlüssel.

import { prefs } from '../prefs.js';
import de from './de.js';

export { SHARED } from './shared.js';

/** Namen der Sprachen in der eigenen Sprache (für die Auswahl) – zugleich die Liste aller Sprachen. */
export const LANGUAGE_NAMES = { de: 'Deutsch', en: 'English', es: 'Español', fr: 'Français', it: 'Italiano' };

/** Nachladen der Sprachdateien (Deutsch ist immer da). */
const LOADERS = {
  en: () => import('./en.js'),
  es: () => import('./es.js'),
  fr: () => import('./fr.js'),
  it: () => import('./it.js'),
};

/**
 * Wörterbuch einer Sprache laden.
 * @param {string} code  Kürzel aus LANGUAGE_NAMES
 * @returns {Promise<Record<string, string|object>>}
 */
export async function loadLanguage(code) {
  if (code === 'de') return de;
  if (!LOADERS[code]) throw new Error(`Unbekannte Sprache: ${code}`);
  return (await LOADERS[code]()).default;
}

/**
 * Sprache wählen: die eingestellte, sonst die erste bekannte des Browsers, sonst Englisch.
 * @param {string} choice  gespeicherte Wahl ('' = automatisch)
 * @param {readonly string[]} [browser]  z. B. navigator.languages
 * @returns {string} Kürzel aus LANGUAGE_NAMES
 */
export function pickLanguage(choice, browser = []) {
  if (LANGUAGE_NAMES[choice]) return choice;
  for (const l of browser) {
    const base = String(l).toLowerCase().split('-')[0];
    if (LANGUAGE_NAMES[base]) return base;
  }
  return browser.length ? 'en' : 'de';
}

/**
 * Platzhalter {name} ersetzen; unbekannte bleiben stehen.
 * @param {string} text
 * @param {Record<string, any>} [params]
 */
export function format(text, params = {}) {
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
}

/**
 * Übersetzungsfunktion für ein Wörterbuch; fehlt ein Schlüssel, gilt fallback, sonst der Schlüssel selbst.
 * @param {Record<string, string|{one: string, other: string}>} dict
 * @param {Record<string, string|{one: string, other: string}>} [fallback]
 * @param {string} [locale]  Sprache für die Mehrzahl-Regeln
 * @returns {(key: string, params?: Record<string, any>) => string}
 */
export function createT(dict, fallback = {}, locale = 'de') {
  const plural = new Intl.PluralRules(locale);
  return (key, params = {}) => {
    let v = dict[key] ?? fallback[key];
    if (v === undefined) return key;
    if (typeof v === 'object') v = v[plural.select(Number(params.count))] ?? v.other;
    return format(v, params);
  };
}

/** Attribute in index.html und was sie setzen. */
export const PAGE_ATTRS = [
  ['data-i18n', (el, s) => (el.textContent = s)],
  ['data-i18n-html', (el, s) => (el.innerHTML = s)],
  ['data-i18n-title', (el, s) => (el.title = s)],
  ['data-i18n-aria', (el, s) => el.setAttribute('aria-label', s)],
  ['data-i18n-placeholder', (el, s) => (el.placeholder = s)],
  ['data-i18n-href', (el, s) => el.setAttribute('href', s)],
];

/**
 * Alle markierten Texte unter root übersetzen.
 * @param {ParentNode} [root]
 * @param {(key: string) => string} [tr]
 */
export function translatePage(root = document, tr = t) {
  for (const [attr, apply] of PAGE_ATTRS) {
    for (const el of root.querySelectorAll(`[${attr}]`)) apply(el, tr(el.getAttribute(attr)));
  }
}

const browserLanguages = globalThis.navigator?.languages?.length ? navigator.languages : [globalThis.navigator?.language].filter(Boolean);

const wanted = pickLanguage(prefs.get('lang'), browserLanguages);
let dict = de;
if (wanted !== 'de') {
  try {
    dict = await loadLanguage(wanted);
  } catch (err) {
    console.warn(`Sprache ${wanted} nicht geladen – weiter auf Deutsch`, err); // z. B. offline und nie geladen
  }
}

/** Sprache, in der die App gerade läuft (Kürzel aus LANGUAGE_NAMES). */
export const lang = dict === de ? 'de' : wanted;

/** Text zum Schlüssel in der aktuellen Sprache (fehlt er, der deutsche). */
export const t = createT(dict, de, lang);

/** Gespeicherte Sprachwahl ('' = wie der Browser). */
export const languageChoice = () => prefs.get('lang');

/**
 * Sprache wählen und die App neu laden.
 * @param {string} choice  Kürzel oder '' für automatisch
 */
export function setLanguage(choice) {
  if (choice) prefs.set('lang', choice);
  else prefs.remove('lang');
  location.reload();
}
