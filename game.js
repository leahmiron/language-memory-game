(function () {
  var $ = function (id) { return document.getElementById(id); };
  var LANGS = Speech.LANGS;
  var PLAYERS = ["🦄", "🐼", "🦖", "🐙", "🦊", "🐥", "🐳", "🐞"];
  var LEVELS = { 1: { stars: "⭐", he: "4 זוגות", pairs: 4 }, 2: { stars: "⭐⭐", he: "6 זוגות", pairs: 6 }, 3: { stars: "⭐⭐⭐", he: "10 זוגות", pairs: 10 } };
  var TOPICS = {
    all: ["🎲", "הכול"], animals: ["🐾", "חיות"], food: ["🍎", "אוכל"], nature: ["🌳", "טבע"], home: ["🏠", "בית"],
    transport: ["🚗", "תחבורה"], body: ["✋", "גוף"], colors: ["🎨", "צבעים"], family: ["👪", "משפחה"], clothes: ["👕", "בגדים"]
  };
  var MAX_TRIES = 3;

  // ---- Saved on this device only ----
  var saved = { player: 0, lang: "en", level: 1, topic: "all", say: true, text: true, romaji: true, words: {} };
  try { Object.assign(saved, JSON.parse(localStorage.getItem("memory-game-2") || "{}")); } catch (e) { /* start fresh */ }
  function save() { try { localStorage.setItem("memory-game-2", JSON.stringify(saved)); } catch (e) { /* private mode */ } }
  function record(w) {
    var k = saved.player + ":" + saved.lang;
    var t = saved.words[k] || (saved.words[k] = {});
    return t[w.id] || (t[w.id] = { seen: 0, ok: 0, hard: 0 });
  }
  function peek(w) { return (saved.words[saved.player + ":" + saved.lang] || {})[w.id] || { seen: 0, ok: 0, hard: 0 }; }

  function text(w) { return w.forms[saved.lang][0]; }
  function el(tag, cls, content) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (content != null) n.textContent = content;
    return n;
  }
  // Windows shows flag emoji as letters, so the flags are pictures.
  function flag(k) {
    if (LANGS[k].flag) return LANGS[k].flag;
    var i = el("img", "flag");
    i.src = "flags/" + k + ".svg";
    i.alt = "";
    return i;
  }
  function wordEl(w) {
    var n = el("div", "word", text(w));
    n.lang = saved.lang;
    if (saved.lang === "ja" && saved.romaji) n.appendChild(el("small", "", w.romaji));
    return n;
  }
  // One syllable, such as 개 or き. The recognizer often returns nothing for these.
  function isShort(w, lang) {
    return (lang === "ko" || lang === "ja") && Match.norm(w.forms[lang][0], lang).replace(/[^aiueoOU]/g, "").length < 2;
  }
  // What the computer heard, with Latin letters for Japanese.
  function heard(s, lang) {
    var latin = lang === "ja" && saved.romaji ? Match.latin(s) : "";
    return "המחשב שמע: \u2066" + s + (latin && latin !== s ? " (" + latin + ")" : "") + "\u2069";
  }
  function show(id) {
    ["setup", "game", "album", "check"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }

  // ---- Setup screen ----
  function picker(box, items, key, onPick) {
    box.textContent = "";
    items.forEach(function (it) {
      var b = el("button", "pick");
      b.type = "button";
      b.appendChild(el("span", "f")).append(it.icon);
      if (it.label) b.appendChild(document.createTextNode(it.label));
      if (it.title) { b.title = it.title; b.setAttribute("aria-label", it.title); }
      b.setAttribute("aria-pressed", saved[key] === it.value);
      b.onclick = function () {
        saved[key] = it.value;
        save();
        [].forEach.call(box.children, function (c) { c.setAttribute("aria-pressed", c === b); });
        if (onPick) onPick();
      };
      box.appendChild(b);
    });
  }
  function voiceNote() {
    $("voiceNote").textContent = Speech.voicesFor(saved.lang).length ? "" :
      "⚠️ לא נמצא במכשיר הזה קול ב" + LANGS[saved.lang].he + ", ולכן המילים לא יושמעו.";
    $("optRomajiRow").hidden = saved.lang !== "ja";
  }
  picker($("players"), PLAYERS.map(function (p, i) { return { icon: p, value: i, title: "שחקן " + (i + 1) }; }), "player");
  picker($("langs"), Object.keys(LANGS).map(function (k) { return { icon: flag(k), label: LANGS[k].name, value: k, title: LANGS[k].he }; }), "lang", function () {
    voiceNote();
    var lang = saved.lang;
    Speech.say(text(WORDS[0]), lang).then(function (r) {
      if (r.result === "silent" && r.voice && lang === saved.lang)
        $("voiceNote").textContent = "⚠️ הקול ב" + LANGS[lang].he + " לא התחיל לדבר. אפשר לבדוק למטה ב-🔧 בדיקת קול ומיקרופון.";
    });
  });
  picker($("levels"), Object.keys(LEVELS).map(function (k) { return { icon: LEVELS[k].stars, label: LEVELS[k].he, value: +k }; }), "level");
  picker($("topics"), Object.keys(TOPICS).map(function (k) { return { icon: TOPICS[k][0], label: TOPICS[k][1], value: k }; }), "topic");
  [["optSay", "say"], ["optText", "text"], ["optRomaji", "romaji"]].forEach(function (o) {
    $(o[0]).checked = saved[o[1]];
    $(o[0]).onchange = function () { saved[o[1]] = $(o[0]).checked; save(); };
  });
  voiceNote();
  if (window.speechSynthesis) speechSynthesis.addEventListener("voiceschanged", voiceNote);

  // ---- Choosing words: some that still need practice, the rest new ----
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickWords() {
    var need = LEVELS[saved.level].pairs;
    var inTopic = WORDS.filter(function (w) { return saved.topic === "all" || w.topic === saved.topic; });
    var pool = inTopic.filter(function (w) { return w.level <= saved.level; });
    if (pool.length < need) pool = inTopic;
    var practice = shuffle(pool.filter(function (w) { var r = peek(w); return r.seen && r.ok < 3; }))
      .sort(function (a, b) { return (peek(b).hard - peek(b).ok) - (peek(a).hard - peek(a).ok); });
    var fresh = shuffle(pool.filter(function (w) { return !peek(w).seen; }));
    var known = shuffle(pool.filter(function (w) { return peek(w).ok >= 3; }));
    var order = practice.slice(0, Math.ceil(need / 2)).concat(fresh, practice.slice(Math.ceil(need / 2)), known);
    // Two words that sound the same (はな: flower, nose) never share a board.
    var used = {}, out = [];
    order.forEach(function (w) {
      var k = Match.norm(text(w), saved.lang);
      if (out.length < need && !used[k]) { used[k] = true; out.push(w); }
    });
    return out;
  }

  // ---- The board ----
  var round = 0, open = [], locked = false, found = 0, words = [], turn = null, micOk = false;

  function layout() {
    var n = words.length * 2, grid = $("grid");
    if (!n || $("game").hidden) return;
    var W = Math.min(innerWidth, 1100) - 28, H = innerHeight - grid.getBoundingClientRect().top - scrollY - 16, gap = 10, best = 0, cols = 2;
    for (var c = 2; c <= n; c++) {
      var rows = Math.ceil(n / c);
      var s = Math.min((W - gap * (c - 1)) / c, (H - gap * (rows - 1)) / rows / 1.1);
      if (s > best) { best = s; cols = c; }
    }
    best = Math.floor(Math.max(68, Math.min(best, 190)));
    cols = Math.min(cols, Math.floor((W + gap) / (best + gap)));
    grid.style.setProperty("--s", best + "px");
    grid.style.gridTemplateColumns = "repeat(" + cols + "," + best + "px)";
    grid.style.gridAutoRows = Math.floor(best * 1.1) + "px";
  }
  addEventListener("resize", layout);

  function newRound() {
    Speech.stop();
    round++;
    turn = null;
    open = []; locked = false; found = 0;
    $("ov").hidden = true;
    $("win").hidden = true;
    $("grid").hidden = false;
    show("game");
    words = pickWords();
    $("grid").textContent = "";
    shuffle(words.concat(words)).forEach(function (w, i) {
      var b = el("button", "card"), inner = el("span", "in"), face = el("span", "fa");
      b.type = "button";
      b.setAttribute("aria-label", "קלף " + (i + 1));
      inner.appendChild(el("span", "ba", "?"));
      face.appendChild(el("span", "em", w.emoji));
      if (saved.text) face.appendChild(wordEl(w));
      inner.appendChild(face);
      b.appendChild(inner);
      b.onclick = function () { flip(b, w); };
      $("grid").appendChild(b);
    });
    score();
    layout();
  }
  function score() { $("score").textContent = "⭐ " + found + " / " + words.length; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function flip(b, w) {
    if (locked || b.classList.contains("f")) return;
    var r = round;
    b.classList.add("f");
    b.setAttribute("aria-label", text(w));
    open.push({ b: b, w: w });
    if (open.length < 2) { Speech.say(text(w), saved.lang); return; }
    locked = true;
    var a = open[0], c = open[1];
    await Promise.all([Speech.say(text(w), saved.lang), wait(900)]);
    if (r !== round) return;
    if (a.w !== c.w) {
      await wait(350);
      if (r !== round) return;
      [a, c].forEach(function (x) { x.b.classList.remove("f"); x.b.setAttribute("aria-label", "קלף"); });
    } else {
      var rec = record(w);
      rec.seen++;
      if (saved.say) {
        var how = await ask(w, r);
        if (r !== round) return;
        if (how === "ok") rec.ok++;
        else if (how === "tried") rec.hard++;
      }
      save();
      a.b.classList.add("m"); c.b.classList.add("m");
      found++;
      score();
      if (found === words.length) win();
    }
    open = [];
    locked = false;
  }

  async function win() {
    var r = round;
    await wait(700);
    if (r !== round) return;
    $("grid").hidden = true;
    $("winWords").textContent = "";
    words.forEach(function (w) {
      var b = el("button", "chip");
      b.appendChild(el("span", "", w.emoji + " "));
      b.appendChild(wordEl(w));
      b.onclick = function () { Speech.say(text(w), saved.lang); };
      $("winWords").appendChild(b);
    });
    $("win").hidden = false;
    $("next").focus();
  }

  // ---- The child's turn to speak ----
  function mic(state, prompt) {
    $("mic").className = "mic " + state;
    $("micIcon").textContent = { speaking: "🔊", opening: "⏳", listening: "🎤", hearing: "👂", ok: "👏", idle: "🎤" }[state];
    if (prompt != null) $("ovPrompt").textContent = prompt;
  }
  // Resolves "ok" (said it), "tried" (three tries, move on) or "skipped".
  function ask(w, r) {
    $("ovEm").textContent = w.emoji;
    $("ovWord").textContent = "";
    if (saved.text) $("ovWord").appendChild(wordEl(w));
    $("ovHeard").textContent = "";
    $("ovSaid").hidden = true;
    $("ovTry").hidden = true;
    $("ov").hidden = false;
    var tries = 0, blanks = 0, short = isShort(w, saved.lang);
    return new Promise(function (resolve) {
      var me = turn = {};
      var alive = function () { return turn === me && r === round; };
      var end = async function (how, pause) {
        if (!alive()) return;
        turn = null;
        Speech.stop();
        await wait(pause || 0);
        if (r === round) $("ov").hidden = true;
        resolve(how);
      };
      var byHand = function (msg) {
        mic("idle", msg);
        $("ovSaid").hidden = false;
      };
      var step = 0;
      async function listen() {
        var s = ++step;
        $("ovTry").hidden = true;
        var res = await Speech.listen({
          lang: saved.lang,
          patient: short || blanks > 0,
          judge: function (g) { return Match.judge(g, w, saved.lang, WORDS); },
          onState: function (st) {
            if (alive() && s === step) mic(st, { opening: "רגע...", listening: "עכשיו אומרים!", hearing: "שומעים אותך..." }[st]);
          }
        });
        if (!alive() || s !== step || res.result === "cancelled") return;
        if (res.result === "ok") {
          mic("ok", "כל הכבוד!");
          $("ovHeard").textContent = "";
          end("ok", 900);
        } else if (res.result === "wrong" || res.result === "unclear") {
          tries++;
          if (res.result === "unclear") blanks++;
          $("ovHeard").textContent = res.heard ? heard(res.heard, saved.lang) : "";
          if (tries >= MAX_TRIES) {
            mic("ok", "ניסיון יפה! ממשיכים");
            await Speech.say(text(w), saved.lang);
            // If the computer never made out a word, it is not the child who found it hard.
            end(blanks === tries ? "skipped" : "tried", 500);
          } else if (res.heard) {
            repeat("כמעט! מקשיבים שוב ואומרים");
          } else {
            repeat(short ? "מילה קצרצרה! אומרים אותה פעמיים" : "שמענו אותך! עוד פעם, חזק וברור", short);
          }
        } else if (res.result === "silence") {
          mic("idle", "לא שמענו. ננסה שוב?");
          $("ovTry").hidden = false;
        } else {
          byHand({
            denied: "אין גישה למיקרופון. אומרים ולוחצים ✅",
            unsupported: "אין כאן זיהוי דיבור. אומרים ולוחצים ✅",
            offline: "אין חיבור לאינטרנט. אומרים ולוחצים ✅",
            broken: "המיקרופון לא מגיב. אומרים ולוחצים ✅"
          }[res.result]);
        }
      }
      async function repeat(msg, twice) {
        var s = ++step;
        $("ovTry").hidden = true;
        mic("speaking", msg || "מקשיבים...");
        await Speech.say(text(w), saved.lang, { twice: twice });
        if (alive() && s === step) micOk ? listen() : byHand("אומרים ולוחצים ✅");
      }
      $("ovAgain").onclick = function () { repeat(); };
      $("ovTry").onclick = listen;
      $("ovSaid").onclick = function () { end("skipped"); };
      $("ovSkip").onclick = function () { end("skipped"); };
      // The word was just read aloud when the card was flipped, so listen right away.
      if (micOk) listen(); else byHand("אומרים ולוחצים ✅");
    });
  }

  $("start").onclick = async function () {
    micOk = false;
    if (saved.say) {
      $("start").disabled = true;
      micOk = await Speech.askForMic();
      $("start").disabled = false;
    }
    newRound();
  };
  $("again").onclick = $("next").onclick = newRound;
  $("back").onclick = function () { round++; turn = null; Speech.stop(); $("ov").hidden = true; show("setup"); };

  // ---- My words ----
  $("openAlbum").onclick = function () {
    var list = $("albumList"), learned = 0;
    list.textContent = "";
    Object.keys(TOPICS).slice(1).forEach(function (t) {
      list.appendChild(el("h2", "", TOPICS[t][0] + " " + TOPICS[t][1]));
      var row = el("div", "row");
      WORDS.filter(function (w) { return w.topic === t; }).forEach(function (w) {
        var ok = peek(w).ok, b = el("button", "tile" + (ok ? "" : " new") + (t === "colors" ? " color" : ""));
        if (ok) learned++;
        b.appendChild(el("span", "f", w.emoji));
        b.appendChild(wordEl(w));
        if (ok >= 3) b.appendChild(el("span", "star", "⭐"));
        b.onclick = function () { Speech.say(text(w), saved.lang); };
        row.appendChild(b);
      });
      list.appendChild(row);
    });
    $("albumCount").textContent = PLAYERS[saved.player] + " " + LANGS[saved.lang].he + ": \u2066" + learned + " / " + WORDS.length + "\u2069";
    show("album");
  };
  $("albumBack").onclick = $("checkBack").onclick = function () { Speech.stop(); show("setup"); };

  // ---- Voice and microphone check ----
  // Android voices have a long name, in the language of the device. Only its last word tells them apart.
  function voiceName(n) { return /^Android /.test(n) ? "Android " + n.split(" ").pop() : n; }

  // How many voices of each kind a language has: "Chrome OS 1, Android 9".
  function voiceCount(lang) {
    var kinds = {};
    Speech.voicesFor(lang).forEach(function (v) {
      var kind = (/^(Chrome OS|Android|eSpeak|Google|Microsoft)/i.exec(v.name) || ["אחר"])[0];
      kinds[kind] = (kinds[kind] || 0) + 1;
    });
    return Object.keys(kinds).map(function (k) { return k + " " + kinds[k]; }).join(", ");
  }

  // Three notes that need no voice. If they are not heard either, the sound of the device is off.
  $("beep").onclick = function () {
    var Audio = window.AudioContext || window.webkitAudioContext, a = new Audio();
    [523, 659, 784].forEach(function (f, i) {
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + 0.05 + i * 0.25;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g); g.connect(a.destination);
      o.start(t); o.stop(t + 0.25);
    });
  };

  var hearing = []; // plays the word of each row
  $("hearAll").onclick = async function () {
    for (var i = 0; i < hearing.length; i++) if (await hearing[i]() === "stopped") return;
  };

  $("openCheck").onclick = function () {
    var list = $("checkList");
    list.textContent = "";
    hearing = Object.keys(LANGS).map(function (k) {
      var w = WORDS[Math.floor(Math.random() * 10)], row = el("div", "checkRow"), out = el("div", "out"), count = voiceCount(k);
      row.appendChild(el("span", "name")).append(flag(k), " " + LANGS[k].he);
      var play = el("button", "small", "🔊 " + w.emoji + " \u2066" + w.forms[k][0] + (k === "ja" ? " (" + w.romaji + ")" : "") + "\u2069"), talk = el("button", "small", "🎤");
      talk.setAttribute("aria-label", "בדיקת מיקרופון ב" + LANGS[k].he);
      async function hear() {
        var tried = [];
        var r = await Speech.say(w.forms[k][0], k, { thorough: true, onVoice: function (n) {
          tried.push(voiceName(n));
          out.textContent = "⏳ " + voiceName(n);
        } });
        if (r.result === "ok") out.textContent = "🔊 " + voiceName(r.voice) + ", אחרי " + (r.ms / 1000).toFixed(1) + " שניות";
        else if (r.result === "silent") out.textContent = tried.length ? "❌ אף קול לא התחיל לדבר: " + tried.join(", ") : "❌ אין קול בשפה הזאת";
        else out.textContent = "";
        return r.result;
      }
      play.onclick = hear;
      talk.onclick = async function () {
        if (!await Speech.askForMic()) { out.textContent = Speech.canListen ? "❌ אין גישה למיקרופון" : "❌ אין זיהוי דיבור בדפדפן הזה"; return; }
        var res = await Speech.listen({
          lang: k, wait: 10000, patient: isShort(w, k),
          judge: function (g) { return Match.judge(g, w, k, WORDS); },
          onState: function (s) { out.textContent = s === "opening" ? "⏳" : "🎤 עכשיו אומרים"; }
        });
        if (res.result === "cancelled") out.textContent = "";
        else if (res.heard) out.textContent = (res.result === "ok" ? "✅ " : "🙂 ") + heard(res.heard, k);
        else out.textContent = { silence: "לא נשמע כלום", unclear: "👂 נשמע קול, אבל לא זוהתה מילה. לנסות שוב, ואפשר לומר אותה פעמיים", denied: "❌ אין גישה למיקרופון", unsupported: "❌ השפה לא נתמכת", offline: "❌ אין אינטרנט", broken: "❌ המיקרופון לא מגיב" }[res.result];
      };
      var side = el("div", "side");
      side.append(out, el("div", "voices", count ? "קולות: " + count : "❌ אין קול בשפה הזאת"));
      row.append(play, talk, side);
      list.appendChild(row);
      return hear;
    });
    show("check");
  };
})();
