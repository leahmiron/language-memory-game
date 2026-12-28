# משחק זיכרון: לומדים מילים

A memory game that teaches children words in English, French, Spanish, Russian, Korean, spoken Arabic and Japanese. The child finds a pair, hears the word, and says it to keep the pair.

Plain HTML and JavaScript, with no build step. Open `index.html` through a web server (Chrome keeps the microphone permission only on https or localhost).

| File | What it holds |
| --- | --- |
| `words.js` | The 150 words. Add a word by adding a line; the format is at the top of the file. |
| `match.js` | Decides whether what the microphone heard counts as the word. Japanese and Korean are compared by sound. |
| `ja-readings.js` | How common Japanese words with kanji are read. Made by `tools/ja-readings.py`; a new word in `words.js` does not need it. |
| `speech.js` | Reading aloud and listening, never both at once. It also picks the voice: on a Chromebook the Android voices come after the others, because they may start very late or not at all, and a voice that stays silent gives its turn to the next one. |
| `game.js`, `style.css`, `index.html` | The screens. |
| `flags/` | One picture per language, because Windows shows flag emoji as letters. |

After changing a script or `style.css`, raise the `?v=` number in `index.html`, so that a browser never mixes old and new files. Every push to `main` updates the site.

Tests: `node --test test/*.test.mjs` for the words and matching, `node test/browser.mjs` for a full game in a browser with a pretend microphone (needs Playwright).

Progress is saved only in the browser on the child's device. Chrome sends the speech to Google to recognise it.
