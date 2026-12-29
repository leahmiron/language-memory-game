# משחק זיכרון: לומדים מילים

A memory game that teaches children words in English, French, Spanish, Russian, Korean, spoken Arabic and Japanese. The child finds a pair, hears the word, and says it to keep the pair.

Plain HTML and JavaScript, with no build step. Open `index.html` through a web server (Chrome keeps the microphone permission only on https or localhost).

| File | What it holds |
| --- | --- |
| `words.js` | The 150 words. Add a word by adding a line; the format is at the top of the file. |
| `match.js` | Decides whether what the microphone heard counts as the word. Japanese and Korean are compared by sound. |
| `ja-readings.js` | How common Japanese words with kanji are read. Made by `tools/ja-readings.py`; a new word in `words.js` does not need it. |
| `speech.js` | Reading aloud and listening, never both at once. It plays the recording of the word. A voice of the device speaks only when the recording cannot be loaded: the voices of a Chromebook may start many seconds late, even after they were cancelled, and then two voices are heard. |
| `voice/` | A recording of every word in every language, `voice/<language>/<word>.mp3`. Record a new word with `tools/record.py`. `tools/say.json` has the words that must be written differently for the voice, such as Russian with stress marks. |
| `game.js`, `style.css`, `index.html` | The screens. |
| `flags/` | One picture per language, because Windows shows flag emoji as letters. |

After changing a script or `style.css`, raise the `?v=` number in `index.html`, so that a browser never mixes old and new files. Every push to `main` updates the site.

Tests: `node --test test/*.test.mjs` for the words and matching, `node test/browser.mjs` for a full game in a browser with a pretend microphone (needs Playwright).

The recordings are computer voices, not people. Most are the voice F3 of [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (OpenRAIL-M). Some Arabic, French and Japanese words, where it was not clear, are an invented voice of [OmniVoice](https://huggingface.co/k2-fsa/OmniVoice) (CC BY-NC 4.0, so not for commercial use). They were checked with two kinds of speech recognition, one that writes words and one that writes sounds, but not by native speakers. The first is not enough: it writes "lait" also when the voice says the t.

The speakers of a Chromebook are weak, so `tools/record.py` makes every word equally loud, about as loud as it can be without distortion.

Progress is saved only in the browser on the child's device. Chrome sends the speech to Google to recognise it.
