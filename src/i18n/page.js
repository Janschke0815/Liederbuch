// Läuft als erstes Modul der Seite (index.html): übersetzt die markierten Texte (data-i18n …), bevor die
// übrigen Module sie lesen oder kopieren (z. B. ui/toolbar.js die Beschriftungen des Menüs).

import { lang, translatePage } from './index.js';

document.documentElement.lang = lang;
translatePage();
