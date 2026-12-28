// The recordings, and how their words are written for the voice.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import "../words.js";

test("every word has a recording in every language", () => {
  for (const lang of ["en", "fr", "es", "ru", "ko", "ar", "ja"])
    for (const w of globalThis.WORDS) {
      const file = `voice/${lang}/${w.id.replace(/ /g, "-")}.mp3`;
      assert.ok(statSync(new URL("../" + file, import.meta.url)).size > 2000, file);
    }
});

test("say.json has only words of the game, and marks the stress in Russian", () => {
  const say = JSON.parse(readFileSync(new URL("../tools/say.json", import.meta.url), "utf8"));
  for (const [lang, words] of Object.entries(say))
    for (const [id, text] of Object.entries(words)) {
      const word = globalThis.WORDS.find((w) => w.id === id);
      assert.ok(word && word.forms[lang], `${lang}/${id}`);
      if (lang === "ru") assert.equal(text.replace(/\u0301/g, ""), word.forms.ru[0]);
    }
  // A new Russian word of more than one syllable needs a stress mark. The letter ё is always stressed.
  for (const w of globalThis.WORDS)
    if ((w.forms.ru[0].match(/[аеиоуыэюя]/g) || []).length > 1 && !w.forms.ru[0].includes("ё")) assert.ok(say.ru[w.id], w.forms.ru[0]);
});
