import test from "node:test";
import assert from "node:assert/strict";
import "../words.js";
import "../match.js";

const { WORDS, Match } = globalThis;
const LANGS = ["en", "fr", "es", "ru", "ko", "ar", "ja"];
const w = (id) => WORDS.find((x) => x.id === id);
const judge = (heard, id, lang = "en") => Match.judge([].concat(heard), w(id), lang, WORDS);

test("every word is complete and unique", () => {
  assert.ok(WORDS.length >= 145, String(WORDS.length));
  assert.equal(new Set(WORDS.map((x) => x.id)).size, WORDS.length);
  assert.equal(new Set(WORDS.map((x) => x.emoji)).size, WORDS.length);
  for (const x of WORDS) {
    assert.ok(x.level >= 1 && x.level <= 3 && x.romaji, x.id);
    for (const l of ["he", ...LANGS]) assert.ok(x.forms[l][0], `${x.id} ${l}`);
  }
});

test("every accepted form passes for its own word", () => {
  for (const l of LANGS) for (const x of WORDS) for (const f of x.forms[l])
    assert.equal(Match.judge([f], x, l, WORDS), "exact", `${l} ${f}`);
});

test("no word passes for a different word, in any language", () => {
  const bad = [];
  for (const l of LANGS) for (const a of WORDS) for (const b of WORDS) {
    if (a === b) continue;
    const said = b.forms[l][0];
    const same = a.forms[l].some((f) => Match.norm(f, l) === Match.norm(said, l));
    if (!same && Match.judge([said], a, l, WORDS) !== "no") bad.push(`${l}: ${said} for ${a.forms[l][0]}`);
  }
  assert.deepEqual(bad, []);
});

test("close pronunciation passes, the old mix-ups do not", () => {
  assert.equal(judge("house", "horse"), "no");
  assert.equal(judge("car", "cat"), "no");
  assert.equal(judge("it's a dog", "dog"), "exact");
  assert.equal(judge("elefant", "elephant"), "close");
  assert.equal(judge(["hoarse", "horse"], "horse"), "exact");
  assert.equal(judge("une pomme", "apple", "fr"), "exact");
  assert.equal(judge("الكلب", "dog", "ar"), "exact");
  assert.equal(judge("犬です", "dog", "ja"), "exact");
  assert.equal(judge("いぬです", "dog", "ja"), "exact");
  assert.equal(judge("猫", "cat", "ja"), "exact");
  assert.equal(judge("", "dog"), "no");
});
