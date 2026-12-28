import test from "node:test";
import assert from "node:assert/strict";
import "../words.js";
import "../ja-readings.js";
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
  assert.equal(judge("المي", "water", "ar"), "exact");
  assert.equal(judge("معلقة", "spoon", "ar"), "exact");
  assert.equal(judge("犬です", "dog", "ja"), "exact");
  assert.equal(judge("いぬです", "dog", "ja"), "exact");
  assert.equal(judge("猫", "cat", "ja"), "exact");
  assert.equal(judge("", "dog"), "no");
});

test("Japanese and Korean are judged by sound", () => {
  // Heard from a real learner who said "ushi": the reason for this rule.
  assert.equal(judge("デュー し", "cow", "ja"), "close");
  for (const [heard, id, lang, want] of [
    ["有志", "cow", "ja", "close"], ["寿司", "cow", "ja", "close"], ["足", "cow", "ja", "no"], ["星", "cow", "ja", "no"],
    ["去る", "monkey", "ja", "exact"], ["気", "tree", "ja", "exact"], ["行き", "snow", "ja", "exact"], ["いいえ", "house", "ja", "exact"],
    ["葉", "tooth", "ja", "exact"], ["葉", "leaf", "ja", "exact"], ["はっぱ", "tooth", "ja", "no"], ["学校", "cow", "ja", "no"],
    ["게", "dog", "ko", "exact"], ["세", "bird", "ko", "exact"], ["입", "leaf", "ko", "exact"], ["코양이", "cat", "ko", "close"],
    ["개개", "dog", "ko", "exact"], ["てて", "hand", "ja", "exact"], ["みみ", "eye", "ja", "no"], ["ママ", "mom", "ja", "exact"],
    ["발", "arm", "ko", "no"], ["손", "cow", "ko", "no"], ["학교", "cat", "ko", "no"]
  ]) assert.equal(judge(heard, id, lang), want, `${heard} for ${id}`);
  assert.equal(Match.latin("寿司"), "sushi");
});

test("long vowels and soft or hard consonants do not fail a Japanese word", () => {
  const soft = { か: "が", き: "ぎ", く: "ぐ", け: "げ", こ: "ご", た: "だ", と: "ど", さ: "ざ", す: "ず" };
  const bad = [];
  for (const x of WORDS) {
    const f = x.forms.ja[0].normalize("NFKC");
    const long = f.replace(/^(.[ゃゅょャュョ]?)/, "$1ー"), voiced = f.replace(/[かきくけこたとさす]/, (c) => soft[c]);
    for (const said of [long, voiced]) if (Match.judge([said], x, "ja", WORDS) === "no") bad.push(`${said} for ${f}`);
  }
  assert.deepEqual(bad, []);
});

test("other Japanese words rarely pass", () => {
  const said = JA_READINGS.trim().split("\n").filter((_, i) => i % 60 === 0).map((l) => l.split(" ")[1]);
  let passed = 0;
  for (const s of said) for (const x of WORDS) if (Match.judge([s], x, "ja", WORDS) === "close") passed++;
  assert.ok(said.length > 100 && passed / (said.length * WORDS.length) < 0.003, `${passed} of ${said.length * WORDS.length}`);
});
