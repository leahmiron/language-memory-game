// Plays the game in a real browser with a pretend voice and a pretend microphone.
// Run: NODE_PATH=$(npm root -g) node test/browser.mjs   (needs playwright; ONLY=part-of-a-name runs one test)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const shots = process.env.SHOTS;
const url = process.env.URL_UNDER_TEST || "file://" + fileURLToPath(new URL("../index.html", import.meta.url));

function fake() {
  const log = (window.LOG = []);
  window.ANSWERS = []; // what the "child" says each time the microphone opens
  let talking = false, live = null;
  const voices = ["en-US", "ja-JP", "ar", "fr-FR", "ko-KR"].map((lang) => ({ lang, name: "Google " + lang }));
  // A test can set VOICES to its own list. A voice with `late` starts after that many ms, or never.
  const synth = {
    getVoices: () => window.VOICES || voices, addEventListener() {},
    cancel() { if (synth.t) { clearTimeout(synth.t); synth.t = 0; talking = false; } },
    speak(u) {
      if (window.VOICES) log.push("try " + u.voice.name);
      if (u.voice.late === "error") { setTimeout(() => u.onerror({ error: "synthesis-failed" }), 5); return; }
      if (u.voice.late === "never") return;
      synth.t = setTimeout(() => {
        if (live) log.push("OVERLAP: spoke while listening");
        talking = true; log.push("say " + u.text); u.onstart && u.onstart();
        synth.t = setTimeout(() => { synth.t = 0; talking = false; u.onend && u.onend(); }, 500);
      }, u.voice.late || 0);
    }
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth });
  // The recordings are pretended too, except in a page with REAL set. NOFILES makes them fail.
  const play = HTMLMediaElement.prototype.play, pause = HTMLMediaElement.prototype.pause;
  let playing = 0;
  HTMLMediaElement.prototype.play = function () {
    if (window.REAL) return play.call(this);
    const name = this.src.split("/voice/")[1];
    if (window.VOICES) log.push("try " + name);
    if (window.NOFILES) return Promise.reject(new Error("no file"));
    if (live) log.push("OVERLAP: spoke while listening");
    talking = true; log.push("say " + name);
    playing = setTimeout(() => { this.onplaying(); playing = setTimeout(() => { playing = 0; talking = false; this.onended(); }, 500); }, 10);
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () { if (playing) { clearTimeout(playing); playing = 0; talking = false; } pause.call(this); };
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  window.SpeechRecognition = window.webkitSpeechRecognition = function () {
    this.start = () => {
      if (talking) log.push("OVERLAP: listened while speaking");
      live = this; log.push("mic " + this.lang + (this.continuous ? " patient" : ""));
      const a = window.ANSWERS.shift();
      if (a === "DEAD") return;
      if (a === "BADLANG") { setTimeout(() => { this.onerror({ error: "language-not-supported" }); live = null; this.onend(); }, 50); return; }
      setTimeout(() => {
        if (live !== this) return;
        this.onaudiostart(); log.push("open");
        // A sound without any word: Chrome just ends, or stays open when continuous.
        if (a === "BLANK") { this.onspeechstart(); if (!this.continuous) this.t = setTimeout(() => { live = null; this.onend(); }, 200); return; }
        if (a == null) { this.t = setTimeout(() => { live = null; this.onerror({ error: "no-speech" }); this.onend(); }, 1500); return; }
        // Answers right after the microphone opens: the case that used to be lost.
        this.t = setTimeout(() => {
          const r = [].concat(a).map((transcript) => ({ transcript })); r.isFinal = true;
          this.onresult({ results: [r] });
        }, 60);
      }, 120);
    };
    this.abort = () => { clearTimeout(this.t); if (live === this) live = null; };
  };
  navigator.mediaDevices.getUserMedia = async () => { if (window.DENY) throw new Error("no"); return { getTracks: () => [] }; };
}

const browser = await chromium.launch();
const pages = {};
async function open(size, saved) {
  const page = await (await browser.newContext({ viewport: size })).newPage();
  page.on("pageerror", (e) => { console.error(e); process.exitCode = 1; });
  await page.addInitScript(fake);
  await page.addInitScript((s) => { if (!localStorage["memory-game-2"]) localStorage["memory-game-2"] = JSON.stringify(s); }, saved);
  page.setDefaultTimeout(10000);
  await page.goto(url);
  pages[Object.keys(pages).length] = page;
  return page;
}
const shot = (page, n) => shots && page.screenshot({ path: `${shots}/${n}.png` });
const cards = (page) => page.$$eval(".card", (c) => c.map((x) => x.querySelector(".em").textContent));
async function openPair(page, n = 0) {
  const e = await cards(page), left = await page.$$eval(".card", (c) => c.map((x) => !x.classList.contains("m")));
  const i = e.findIndex((_, k) => left[k]), j = e.findIndex((x, k) => k !== i && x === e[i]);
  await page.locator(".card").nth(i).click(); await page.waitForTimeout(80);
  await page.locator(".card").nth(j).click();
  return e[i];
}
const form = (page, emoji, lang) => page.evaluate(([e, l]) => WORDS.find((w) => w.emoji === e).forms[l][0], [emoji, lang]);
const noOverlap = async (page) => assert.deepEqual((await page.evaluate(() => LOG)).filter((x) => x.startsWith("OVERLAP")), []);
const chromebook = { width: 1366, height: 650 };

const tests = {
  async "a whole game, answering at once"() {
    const page = await open(chromebook, { lang: "ja", level: 1 });
    await shot(page, "setup"); await page.click("#start");
    await page.waitForSelector(".card"); await shot(page, "board");
    for (let k = 0; k < 4; k++) {
      const e = (await cards(page))[await page.$$eval(".card", (c) => c.findIndex((x) => !x.classList.contains("m")))];
      await page.evaluate((a) => ANSWERS.push(a), await form(page, e, "ja"));
      const t = Date.now(); await openPair(page);
      await page.waitForFunction((n) => document.querySelectorAll(".card.m").length === n, 2 * k + 2, { timeout: 5000 });
      assert.ok(Date.now() - t < 3500, "slow turn " + (Date.now() - t));
    }
    await page.waitForSelector("#next"); await shot(page, "win"); await noOverlap(page);
    const s = await page.evaluate(() => JSON.parse(localStorage["memory-game-2"]).words["0:ja"]);
    assert.equal(Object.values(s).filter((x) => x.ok === 1).length, 4);
    await page.click("#back"); await page.click("#openAlbum"); await shot(page, "album");
    assert.match(await page.textContent("#albumCount"), /4 \/ 150/);
  },
  async "three wrong tries move on kindly; listen again works"() {
    const page = await open(chromebook, { lang: "en", level: 1 });
    await page.click("#start"); await page.evaluate(() => ANSWERS.push("computer", "computer", "computer"));
    await openPair(page); await page.waitForFunction(() => document.querySelector("#ovHeard").textContent.includes("computer")); await shot(page, "wrong");
    await page.waitForSelector(".card.m", { timeout: 9000 }); await noOverlap(page);
    assert.equal(await page.evaluate(() => LOG.filter((x) => x === "open").length), 3);
    await openPair(page); await page.waitForSelector(".mic.listening"); await shot(page, "listening");
    await page.click("#ovAgain"); await page.waitForSelector(".mic.speaking"); await page.waitForSelector(".mic.listening");
    await noOverlap(page); await page.click("#ovSkip"); await page.waitForFunction(() => document.querySelectorAll(".card.m").length === 4);
  },
  async "a slow child: the microphone reopens after a pause"() {
    const page = await open(chromebook, { lang: "en", level: 1 });
    await page.click("#start");
    const e = (await cards(page))[0]; await page.evaluate((a) => ANSWERS.push(null, null, a), await form(page, e, "en"));
    await openPair(page); await page.waitForSelector(".card.m", { timeout: 9000 }); await noOverlap(page);
  },
  async "a stuck microphone recovers; an unsupported Arabic falls back"() {
    const page = await open(chromebook, { lang: "ar", level: 1 });
    await page.click("#start");
    const e = (await cards(page))[0]; await page.evaluate((a) => ANSWERS.push("BADLANG", "DEAD", a), await form(page, e, "ar"));
    await openPair(page); await page.waitForSelector(".card.m", { timeout: 12000 });
    assert.deepEqual(await page.evaluate(() => LOG.filter((x) => x.startsWith("mic"))), ["mic ar-IL", "mic ar-LB", "mic ar-LB"]);
  },
  async "a sound without a word: the microphone becomes patient"() {
    const page = await open(chromebook, { lang: "en", level: 1 });
    await page.click("#start");
    const e = (await cards(page))[0]; await page.evaluate((a) => ANSWERS.push("BLANK", a), await form(page, e, "en"));
    await openPair(page); await page.waitForSelector(".card.m", { timeout: 6000 }); await noOverlap(page);
    assert.deepEqual(await page.evaluate(() => LOG.filter((x) => x.startsWith("mic"))), ["mic en-US", "mic en-US patient"]);
  },
  async "a one-syllable word that is never recognised does not trap or blame the child"() {
    const page = await open(chromebook, { lang: "ko", level: 1, topic: "body" });
    await page.click("#start");
    const at = await page.evaluate(() => {
      const e = [...document.querySelectorAll(".card .em")].map((x) => x.textContent);
      const i = e.findIndex((x) => WORDS.find((w) => w.emoji === x).forms.ko[0].length === 1);
      ANSWERS.push("BLANK", "BLANK", "BLANK");
      return [i, e.lastIndexOf(e[i]), e[i]];
    });
    await page.locator(".card").nth(at[0]).click(); await page.waitForTimeout(80); await page.locator(".card").nth(at[1]).click();
    await page.waitForFunction(() => /פעמיים/.test(document.querySelector("#ovPrompt").textContent)); await shot(page, "twice");
    await page.waitForSelector(".card.m", { timeout: 20000 }); await noOverlap(page);
    const word = await form(page, at[2], "ko"), log = await page.evaluate(() => LOG);
    assert.ok(log.includes(`say ${word}, ${word}`)); assert.equal(log.filter((x) => x === "mic ko-KR patient").length, 3);
    const s = await page.evaluate(() => Object.values(JSON.parse(localStorage["memory-game-2"]).words["0:ko"])[0]);
    assert.deepEqual(s, { seen: 1, ok: 0, hard: 0 });
  },
  async "a Chromebook: a silent voice gives its turn to one that speaks"() {
    const page = await open(chromebook, { lang: "en", level: 1 });
    const android = (code, late, kind = "local") => ({ lang: code.slice(0, 2) + "-" + code.slice(3, 5).toUpperCase(), name: `Android שירותי Google לזיהוי דיבור והמרת טקסט לדיבור ${code}-${kind}`, localService: kind === "local", late });
    await page.evaluate((v) => { window.VOICES = v; }, [
      android("en-us-x-iol", "never"), { lang: "en-US", name: "Chrome OS US English 8" }, { lang: "en-US", name: "eSpeak English" },
      android("fr-fr-x-frd", "never"), android("fr-fr-x-fra", 0, "network"), { lang: "fr-FR", name: "Chrome OS français 1", late: "never" }, { lang: "fr-FR", name: "eSpeak French" },
      android("ru-ru-x-ruf", "error"), android("ru-ru-x-rud", "never", "network"), { lang: "ru-RU", name: "eSpeak Russian" }
    ]);
    const tries = () => page.evaluate(() => LOG.splice(0).filter((x) => x.startsWith("try")).map((x) => x.slice(4).replace(/ שירותי .* לדיבור/, "")));
    // The voice of ChromeOS comes before the Android one, so nobody waits.
    await page.locator("#langs button").nth(0).click(); await page.waitForFunction(() => LOG.includes("say dog"), null, { timeout: 1000 });
    assert.deepEqual(await tries(), ["Chrome OS US English 8"]);
    // A silent voice gives way to the recording, and the next word uses the recording at once.
    await page.click("#openCheck"); const hear = (n) => page.locator(".checkRow").nth(n).locator("button").first().click(), said = (ms) => page.waitForFunction(() => LOG.some((x) => x.startsWith("say")), null, { timeout: ms });
    await hear(1); await said(6000);
    const fr = await tries(); assert.equal(fr[0], "Chrome OS français 1"); assert.match(fr[1], /^fr\/[a-z]+\.mp3$/); assert.equal(fr.length, 2);
    await page.waitForFunction(() => document.querySelectorAll(".checkRow .out")[1].textContent.startsWith("🔊 הקלטה"));
    await hear(1); await said(1000); assert.deepEqual(await tries(), [fr[1]]);
    // Android voices come after the recording. Nobody waits for them.
    await hear(3); await said(1000); assert.match((await tries()).join(), /^ru\/[a-z]+\.mp3$/);
    // Without the recordings: an error moves on at once, and eSpeak is the last resort.
    await page.evaluate(() => { window.NOFILES = true; });
    await hear(3); await said(6000); assert.deepEqual((await tries()).slice(1), ["Android ru-ru-x-ruf-local", "Android ru-ru-x-rud-network", "eSpeak Russian"]);
    await shot(page, "check-chromebook");
  },
  async "no voice starts: the game says so, and goes on to the microphone"() {
    const page = await open(chromebook, { lang: "en", level: 1 });
    await page.evaluate(() => { window.NOFILES = true; window.VOICES = ["a", "b", "c"].map((x) => ({ lang: "ru-RU", name: "Android " + x, localService: true, late: x === "a" ? 7000 : "never" })); });
    await page.locator("#langs button").nth(3).click();
    // Impatient presses on the same language must not send the voice back to the beginning.
    for (let i = 0; i < 3; i++) { await page.waitForTimeout(700); await page.locator("#langs button").nth(3).click(); }
    await page.waitForFunction(() => /לא התחיל לדבר/.test(document.querySelector("#voiceNote").textContent), null, { timeout: 5000 });
    assert.deepEqual(await page.evaluate(() => LOG.filter((x) => x.startsWith("try"))), ["try ru/dog.mp3", "try Android a"]);
    await shot(page, "silent"); await page.click("#start");
    const e = (await cards(page))[0]; await page.evaluate((a) => ANSWERS.push(a), await form(page, e, "ru"));
    await openPair(page); await page.waitForSelector(".card.m", { timeout: 9000 }); await noOverlap(page);
  },
  async "a recording really plays"() {
    const page = await open(chromebook, { lang: "ar", level: 1 });
    const r = await page.evaluate(async () => {
      window.REAL = true; window.VOICES = [];
      return [await Speech.say(WORDS[0], "ar"), await Speech.say(WORDS.find((w) => w.id === "ice cream"), "ko", { twice: true })];
    });
    for (const x of r) { assert.equal(x.result, "ok"); assert.equal(x.voice, "הקלטה"); assert.ok(x.ms < 1500, x.ms); }
  },
  async "no microphone permission: answer by hand"() {
    const page = await open(chromebook, { lang: "fr", level: 2 });
    await page.evaluate(() => { window.DENY = true; }); await page.click("#start");
    await openPair(page); await page.click("#ovSaid"); await page.waitForSelector(".card.m");
  },
  async "leaving in the middle is clean; every topic and level deals a board"() {
    const page = await open(chromebook, { lang: "en", level: 3 });
    await page.click("#start"); await shot(page, "board20"); await openPair(page); await page.waitForSelector(".mic.listening");
    await page.evaluate(() => document.querySelector("#back").click());
    assert.ok(await page.isHidden("#ov"));
    for (let l = 0; l < 3; l++) for (let t = 0; t < 10; t++) {
      await page.locator("#levels button").nth(l).click(); await page.locator("#topics button").nth(t).click();
      await page.click("#start"); await page.waitForSelector("#game:not([hidden])");
      const n = (await cards(page)).length; assert.ok(n >= 8 && n <= 20 && n % 2 === 0, `level ${l} topic ${t}: ${n}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `scrolls: level ${l} topic ${t}`);
      await page.click("#back");
    }
    await page.click("#openCheck"); await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
    await page.click("#beep"); await page.click("#hearAll");
    await page.waitForFunction(() => [...document.querySelectorAll(".checkRow .out")].every((x) => /^(🔊|❌)/.test(x.textContent))); await shot(page, "check");
    assert.deepEqual([await page.locator("#langs img").count(), await page.locator("#checkList img").count()], [6, 6]);
    assert.doesNotMatch(await page.textContent("body"), /[\u{1F1E6}-\u{1F1FF}]/u, "a flag emoji, which Windows shows as letters");
    const phone = await open({ width: 390, height: 760 }, { lang: "ru", level: 2 });
    await shot(phone, "phone-setup"); await phone.click("#start"); await shot(phone, "phone-board");
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
};
const chosen = Object.entries(tests).filter(([name]) => name.includes(process.env.ONLY || ""));
await Promise.all(chosen.map(async ([name, fn]) => {
  try { await fn(); console.log("ok   " + name); } catch (e) { process.exitCode = 1; console.log("FAIL " + name + "\n" + e.stack.slice(0, 500)); }
}));
if (process.exitCode) for (const p of Object.values(pages)) console.log(JSON.stringify(await p.evaluate(() => [localStorage["memory-game-2"], document.querySelector("#ovPrompt").textContent, LOG]).catch((e) => e.message)));
await browser.close();
