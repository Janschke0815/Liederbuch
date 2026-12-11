// Die wenigen Texte, die die App in allen Sprachen zugleich kennen muss, ohne alle Sprachdateien zu laden:
// das unveränderte Beispiellied erkennen (sample.js) und den Standardnamen des ersten Liederbuchs
// (books.js) – auch wenn sie in einer anderen Sprache angelegt wurden. tests/i18n.test.js prüft, dass die
// Werte mit den Sprachdateien übereinstimmen.

/** Kürzel -> Auszug aus dem Wörterbuch. */
export const SHARED = {
  de: { 'books.personalName': 'Mein Liederbuch', 'content.verseN': 'Strophe {n}', 'content.interlude': 'Zwischenspiel', 'core.abc-import.melodie': 'Melodie' },
  en: { 'books.personalName': 'My songbook', 'content.verseN': 'Verse {n}', 'content.interlude': 'Interlude', 'core.abc-import.melodie': 'Melody' },
  es: { 'books.personalName': 'Mi cancionero', 'content.verseN': 'Estrofa {n}', 'content.interlude': 'Interludio', 'core.abc-import.melodie': 'Melodía' },
  fr: { 'books.personalName': 'Mon carnet de chants', 'content.verseN': 'Couplet {n}', 'content.interlude': 'Interlude', 'core.abc-import.melodie': 'Mélodie' },
  it: { 'books.personalName': 'Il mio canzoniere', 'content.verseN': 'Strofa {n}', 'content.interlude': 'Interludio', 'core.abc-import.melodie': 'Melodia' },
};
