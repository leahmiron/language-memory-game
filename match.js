// Decides whether what the microphone heard counts as the target word.
// A close pronunciation passes. A different word from the game does not.
(function (root) {
  // ---- Japanese and Korean are compared by sound, not by spelling ----
  // The recognizer always writes some real word: "ushi" (cow) can come back as 有志 or
  // 寿司, and a correct 개 (dog) as 게, which sounds the same. So both sides become a
  // string with one letter per sound. Capitals and x, c, q are single sounds too:
  // x = sh, c = ch, q = ts, N = ng or ん, O = ㅓ, U = ㅡ, K T P = the end of a syllable.
  var KANA = { "し": "xi", "じ": "ji", "ち": "ci", "ぢ": "ji", "つ": "qu", "づ": "zu", "ふ": "fu", "わ": "wa", "を": "o", "ん": "N", "ゔ": "vu" };
  ["あいうえお", "kかきくけこ", "gがぎぐげご", "sさ-すせそ", "zざ-ずぜぞ", "tた--てと", "dだ--でど", "nなにぬねの", "hはひ-へほ",
    "bばびぶべぼ", "pぱぴぷぺぽ", "mまみむめも", "yや-ゆ-よ", "rらりるれろ"].forEach(function (row) {
    var k = row.slice(0, -5);
    row.slice(-5).split("").forEach(function (c, i) { if (c !== "-") KANA[c] = k + "aiueo"[i]; });
  });
  var SMALL = { "ゃ": "ya", "ゅ": "yu", "ょ": "yo", "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o" };

  function hiragana(s) {
    return s.normalize("NFKC").toLowerCase().replace(/[\u30a1-\u30f6]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x60);
    }).replace(/[^\p{L}\p{N}ー]/gu, "");
  }
  function isKana(s) { return /^[\u3041-\u3096\u30a1-\u30f6ー]+$/.test(s); }
  function kanaSound(s) {
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (SMALL[c]) {
        // ki + small ya = kya, shi + small ya = sha, fu + small a = fa.
        var before = out.slice(-1), k = out.slice(-2, -1), glide = SMALL[c];
        if (/[iueo]/.test(before)) out = out.slice(0, -1) + (!k && before === "u" ? "w" : "");
        out += /[xcj]/.test(k) ? glide.replace("y", "") : glide;
      } else if (c !== "っ" && c !== "ー") out += KANA[c] || c;
    }
    // Long and short vowels count as the same: nobody should fail on length.
    return out.replace(/([aiueo])\1+/g, "$1").replace(/ou/g, "o").replace(/ei/g, "e");
  }

  var KO_FIRST = ["g", "G", "n", "d", "D", "r", "m", "b", "B", "s", "S", "", "j", "J", "c", "k", "t", "p", "h"];
  var KO_VOWEL = ["a", "e", "ya", "ye", "O", "e", "yO", "ye", "o", "wa", "we", "we", "yo", "u", "wO", "we", "wi", "yu", "U", "Ui", "i"];
  var KO_LAST = " KKKnnnTrKmrrrPrmPPTTNTTKTPT";
  function hangulSound(s) {
    return s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/[가-힣]/g, function (c) {
      var n = c.charCodeAt(0) - 0xac00;
      return KO_FIRST[Math.floor(n / 588)] + KO_VOWEL[Math.floor(n % 588 / 28)] + KO_LAST[n % 28].trim();
    });
  }

  // Sounds that children, learners and the recognizer often swap, and what a swap costs.
  // Any other change of a sound costs 1.
  var SWAPS = [
    [0.3, "bpBPv", "dtDT", "gkGK", "cjJ", "sS", "zj", "hf", "oO", "uU", "yi", "wuo"],
    [0.4, "mnN", "sxz", "qsz", "qcj"],
    [0.5, "xcj", "tqc", "fpv", "hx", "dr", "ou", "OU", "Oa", "ie"],
    [0.6, "hkg", "hrg", "nr", "nd", "mb", "wbr", "dzj", "ea", "eO", "ao", "iU"],
    [0.8, "iu", "Ue", "eo", "au", "ue"]
  ];
  var swapCost = {}, gapCost = { y: 0.4, w: 0.4, h: 0.5, N: 0.5, K: 0.5, T: 0.5, P: 0.5, i: 0.6, u: 0.6, U: 0.6, r: 0.8, a: 0.8, e: 0.8, o: 0.8, O: 0.8 };
  SWAPS.slice().reverse().forEach(function (row) {
    row.slice(1).forEach(function (g) {
      g.split("").forEach(function (a) { g.split("").forEach(function (b) { swapCost[a + b] = row[0]; }); });
    });
  });
  function swap(a, b, bySound) { return a === b ? 0 : bySound && swapCost[a + b] || 1; }
  // The first consonant is the one most often lost or made up.
  function gap(s, i, bySound) {
    if (!bySound) return 1;
    var c = gapCost[s[i]] || 1;
    return i === 0 && !/[aiueoOU]/.test(s[0]) ? Math.min(c, 0.5) : c;
  }
  function distance(a, b, bySound) {
    var prev = [0], cur, i, j;
    for (j = 1; j <= b.length; j++) prev[j] = prev[j - 1] + gap(b, j - 1, bySound);
    for (i = 1; i <= a.length; i++) {
      cur = [prev[0] + gap(a, i - 1, bySound)];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + gap(a, i - 1, bySound), cur[j - 1] + gap(b, j - 1, bySound),
          prev[j - 1] + swap(a[i - 1], b[j - 1], bySound));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // How a written Japanese word is read, in hiragana: 有志 gives ["ゆうし"].
  var readings = null;
  function readingsOf(word) {
    if (!readings) {
      readings = new Map();
      var add = function (w, kana) {
        var list = readings.get(w) || [];
        if (list.indexOf(kana) < 0) readings.set(w, list.concat(kana));
      };
      (root.WORDS || []).forEach(function (w) {
        w.forms.ja.forEach(function (f) { if (!isKana(f)) add(hiragana(f), hiragana(w.forms.ja[0])); });
      });
      (root.JA_READINGS || "").trim().split("\n").forEach(function (line) {
        var p = line.split(" ");
        p.slice(1).forEach(function (w) { add(w, p[0]); });
      });
    }
    return readings.get(word);
  }

  // All the ways a text may sound. Only written Japanese has more than one.
  function norms(s, lang) {
    if (lang === "ko") s = hangulSound(s);
    else if (lang === "ja") {
      s = hiragana(s);
      var kana = readingsOf(s);
      if (kana) return kana.map(kanaSound);
      s = kanaSound(s);
    } else {
      // NFD drops accents (é → e) and Arabic vowel marks and hamzas.
      s = s.toLowerCase().normalize("NFD").replace(/œ/g, "oe").replace(/\p{M}/gu, "");
      if (lang === "ar") s = s.replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ـ/g, "");
      s = s.replace(/[^\p{L}\p{N}]/gu, "");
    }
    return s ? [s] : [];
  }
  function norm(s, lang) { return norms(s, lang)[0] || ""; }

  // "It's a ..." endings that Japanese and Korean attach without a space.
  var ENDINGS = { ja: /(ですよ|ですね|です|だよ|だね|だ)$/, ko: /(이에요|예요|입니다|이야|야)$/ };

  var TWICE = /^(.+?)\1+$/;

  // Every run of up to 4 words, so "it's a dog" still contains "dog".
  // Each piece is { raw, sounds }.
  function pieces(text, lang) {
    var parts = text.trim().split(/[\s'’]+/), out = [], i, n;
    var add = function (raw) {
      var sounds = norms(raw, lang);
      // A short word said twice comes back as one word: 개개, てて.
      if (lang === "ko" || lang === "ja") sounds = sounds.concat(sounds.filter(function (s) { return TWICE.test(s); })
        .map(function (s) { return s.replace(TWICE, "$1"); }));
      if (sounds.length) out.push({ raw: raw, sounds: sounds });
    };
    for (i = 0; i < parts.length; i++) {
      for (n = 1; n <= 4 && i + n <= parts.length; n++) {
        var raw = parts.slice(i, i + n).join("");
        add(raw);
        var bare = ENDINGS[lang] ? raw.replace(ENDINGS[lang], "") : raw;
        if (bare !== raw) add(bare);
        if (lang === "ar" && raw.length > 3 && raw.indexOf("ال") === 0) add(raw.slice(2));
      }
    }
    return out;
  }

  var cache = new Map();
  function forms(word, lang) {
    var c = cache.get(word);
    if (!c) cache.set(word, c = {});
    // Japanese forms with kanji are found through their reading.
    return c[lang] || (c[lang] = word.forms[lang].filter(function (f) { return lang !== "ja" || isKana(f); })
      .map(function (f) { return norm(f, lang); }));
  }

  // How far a pronunciation may be from the word and still pass.
  function allowed(form, bySound) {
    if (!bySound) return form.length < 3 ? 0 : Math.max(1, Math.floor(form.length / 3));
    return form.length < 3 ? 0.5 : Math.max(0.9, form.length * 0.22);
  }

  // Returns "exact", "close" or "no".
  // `heard` is the list of guesses from the recognizer, best guess first.
  function judge(heard, target, lang, words) {
    var bySound = lang === "ja" || lang === "ko";
    var want = forms(target, lang);
    var others = words.filter(function (w) { return w !== target; })
      .map(function (w) { return forms(w, lang).filter(function (f) { return want.indexOf(f) < 0; }); });
    var isTarget = function (p) { return p.sounds.some(function (s) { return want.indexOf(s) > -1; }); };
    var isOther = function (p) {
      return p.sounds.some(function (s) { return others.some(function (fs) { return fs.indexOf(s) > -1; }); });
    };
    var guesses = heard.map(function (h) { return pieces(h, lang); });
    if (!guesses.length || !guesses[0].length) return "no";

    // Longest first, so "teddy bear" is a teddy bear and not a bear.
    var known = guesses[0].filter(function (p) { return isTarget(p) || isOther(p); })
      .sort(function (a, b) { return b.raw.length - a.raw.length || isTarget(b) - isTarget(a); });
    if (known.length) {
      var inside = known.slice(1).some(function (p) { return isTarget(p) && known[0].raw.indexOf(p.raw) < 0; });
      return isTarget(known[0]) || inside ? "exact" : "no";
    }
    if (guesses.some(function (g) { return g.some(isTarget); })) return "exact";

    var ok = guesses.some(function (g) {
      var all = Math.max.apply(null, g.map(function (p) { return p.raw.length; }));
      return g.some(function (p) {
        // A stray syllable of a longer sentence is not the word.
        if (bySound && p.raw.length * 2 < all) return false;
        return p.sounds.some(function (s) {
          return want.some(function (f) {
            var d = distance(s, f, bySound);
            if (d > allowed(f, bySound) + 1e-9) return false;
            // Must sound more like the target than like any other word in the game.
            return others.every(function (fs) { return fs.every(function (o) { return distance(s, o, bySound) > d; }); });
          });
        });
      });
    });
    return ok ? "close" : "no";
  }

  // Japanese in Latin letters, for people who do not read it. "" when the reading is not known.
  function latin(s) {
    s = norm(s, "ja").replace(/x/g, "sh").replace(/c/g, "ch").replace(/q/g, "ts").replace(/N/g, "n");
    return /^[a-z]+$/.test(s) ? s : "";
  }

  root.Match = { judge: judge, norm: norm, latin: latin };
})(typeof window === "undefined" ? globalThis : window);
