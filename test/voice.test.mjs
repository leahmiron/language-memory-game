// Every word has a recording in every language.
import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import "../words.js";

test("every word has a recording in every language", () => {
  for (const lang of ["en", "fr", "es", "ru", "ko", "ar", "ja"])
    for (const w of globalThis.WORDS) {
      const file = `voice/${lang}/${w.id.replace(/ /g, "-")}.mp3`;
      assert.ok(statSync(new URL("../" + file, import.meta.url)).size > 2000, file);
    }
});
