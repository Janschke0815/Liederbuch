# `src/sample.js`

[← Übersicht](README.md)

Beispiellied für ein leeres Liederbuch (gemeinfrei) und Vorlage für „Neues Lied“ – Abschnittsnamen in der Sprache der App (src/i18n). Ob ein Lied noch das unveränderte Beispiel ist, prüft isSampleSong in allen Sprachen (die Sprache kann seit dem Anlegen gewechselt haben).

**Benutzt:** [`i18n/index.js`](i18n/index.md)  
**Benutzt von:** [`app.js`](app.md), [`ui/song-actions.js`](ui/song-actions.md)

## Exportiert

### `sampleSong(tr)`

Beispiellied mit den Abschnittsnamen aus tr.

| Parameter | Typ | Bedeutung |
|---|---|---|
| `tr` | `(key: string, params?: object) => string` | Übersetzungsfunktion (i18n createT) |

### `SAMPLE_SONG`

`= sampleSong(t)`

Beispiellied in der Sprache der App.

### `isSampleSong(text)`

Ist der Text das unveränderte Beispiellied (in irgendeiner Sprache)?

| Parameter | Typ | Bedeutung |
|---|---|---|
| `text` | `string` |  |

### `NEW_SONG_TEMPLATE`

`= `{title: ${t('content.newSong')}}`

Vorlage für „Neues Lied“.
