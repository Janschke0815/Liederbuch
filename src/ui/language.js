// Sprache der Oberfläche (Fahrplan 36): Auswahl unter Einstellungen → App. Wirkt sofort – die App lädt
// neu, weil die meisten Texte beim Start entstehen. Texte und Sprachwahl: src/i18n.

import { LANGUAGE_NAMES, languageChoice, pickLanguage, setLanguage, t } from '../i18n/index.js';
import { $ } from './dom.js';
import { flushSave } from './song.js';

const select = $('#st-lang');
const browserLang = pickLanguage('', navigator.languages?.length ? navigator.languages : [navigator.language]);

select.replaceChildren(
  new Option(t('settings.lang.auto', { name: LANGUAGE_NAMES[browserLang] }), ''),
  ...Object.entries(LANGUAGE_NAMES).map(([code, name]) => new Option(name, code)),
);
select.value = languageChoice();
// Solange Englisch unvollständig ist, sagen wir es dazu
select.closest('.st-row').querySelector('.st-hint').append(' ', t('settings.lang.partial'));

select.addEventListener('change', async (e) => {
  e.stopPropagation(); // kein Teil der Darstellungs-Einstellungen („Speichern“)
  if (select.value === languageChoice()) return;
  await flushSave();
  setLanguage(select.value);
});
