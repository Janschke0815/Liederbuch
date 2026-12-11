// Beispiellied für ein leeres Liederbuch (gemeinfrei) und Vorlage für „Neues Lied“ – Abschnittsnamen in der
// Sprache der App (src/i18n). Ob ein Lied noch das unveränderte Beispiel ist, prüft isSampleSong in allen
// Sprachen (die Sprache kann seit dem Anlegen gewechselt haben).

import { LANGUAGES, createT, t } from './i18n/index.js';

/**
 * Beispiellied mit den Abschnittsnamen aus tr.
 * @param {(key: string, params?: object) => string} tr  Übersetzungsfunktion (i18n createT)
 */
export const sampleSong = (tr) => `{title: Amazing Grace}
{artist: John Newton}
{key: G}
{time: 3/4}

{start_of_verse: ${tr('content.verseN', { n: 1 })}}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That saved a wretch like [D]me [D7]
I [G]once was [G7]lost, but [C]now am [G]found
Was [Em]blind, but [D]now I [G]see
{end_of_verse}

{start_of_verse: ${tr('content.verseN', { n: 2 })}}
'Twas [G]grace that [G7]taught my [C]heart to [G]fear
And grace my fears re[D]lieved [D7]
How [G]precious [G7]did that [C]grace ap[G]pear
The [Em]hour I [D]first be[G]lieved
{end_of_verse}

{start_of_part: ${tr('content.interlude')}}
| [G] | [C] [G] | [D] | [G] |
{end_of_part}

{start_of_tab: ${tr('core.abc-import.melodie')}}
G|-------0---0-2-0---|
D|---0-4---4-------2-|
{end_of_tab}
`;

/** Beispiellied in der Sprache der App. */
export const SAMPLE_SONG = sampleSong(t);

const ALL_SAMPLES = new Set(Object.values(LANGUAGES).map((dict) => sampleSong(createT(dict))));

/**
 * Ist der Text das unveränderte Beispiellied (in irgendeiner Sprache)?
 * @param {string} text
 */
export const isSampleSong = (text) => ALL_SAMPLES.has(text);

/** Vorlage für „Neues Lied“. */
export const NEW_SONG_TEMPLATE = `{title: ${t('content.newSong')}}
{artist: }
{key: }

{start_of_verse: ${t('content.verseN', { n: 1 })}}
[G]${t('content.lyricsWithChords')}
{end_of_verse}

{start_of_chorus: ${t('content.chorus')}}
[D]${t('content.chorus')}
{end_of_chorus}
`;
