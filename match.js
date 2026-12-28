// Decides whether what the microphone heard counts as the target word.
// A close pronunciation passes. A different word from the game does not.
(function (root) {
  function norm(s, lang) {
    s = s.toLowerCase();
    if (lang === "ja") {
      // Katakana to hiragana, so ネコ and ねこ compare equal.
      s = s.normalize("NFKC").replace(/[\u30a1-\u30f6]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0x60);
      });
      return s.replace(/[^\p{L}\p{N}ー]/gu, "");
    }
    // NFD drops accents (é → e), Arabic vowel marks and hamzas, and splits
    // Korean syllables into letters so that a close syllable counts as close.
    s = s.normalize("NFD").replace(/œ/g, "oe").replace(/\p{M}/gu, "");
    if (lang === "ar") s = s.replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ـ/g, "");
    return s.replace(/[^\p{L}\p{N}]/gu, "");
  }

  function distance(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // "It's a ..." endings that Japanese and Korean attach without a space.
  var ENDINGS = {
    ja: /(ですよ|ですね|です|だよ|だね|だ)$/,
    ko: new RegExp("(" + ["이에요", "예요", "입니다", "이야", "야"].map(function (e) { return norm(e, "ko"); }).join("|") + ")$")
  };

  // Every run of up to 4 words, so "it's a dog" still contains "dog".
  function pieces(text, lang) {
    var parts = text.trim().split(/[\s'’]+/), out = [], i, n;
    for (i = 0; i < parts.length; i++) {
      for (n = 1; n <= 4 && i + n <= parts.length; n++) {
        var p = norm(parts.slice(i, i + n).join(""), lang);
        if (p) {
          out.push(p);
          var bare = ENDINGS[lang] ? p.replace(ENDINGS[lang], "") : p;
          if (bare && bare !== p) out.push(bare);
          if (lang === "ar" && p.length > 4 && p.indexOf("ال") === 0) out.push(p.slice(2));
        }
      }
    }
    return out;
  }

  var cache = new Map();
  function forms(word, lang) {
    var c = cache.get(word);
    if (!c) cache.set(word, c = {});
    return c[lang] || (c[lang] = word.forms[lang].map(function (f) { return norm(f, lang); }));
  }

  function closest(ps, fs) {
    var best = 99;
    ps.forEach(function (p) { fs.forEach(function (f) { best = Math.min(best, distance(p, f)); }); });
    return best;
  }

  // Returns "exact", "close" or "no".
  // `heard` is the list of guesses from the recognizer, best guess first.
  function judge(heard, target, lang, words) {
    var want = forms(target, lang);
    var isTarget = function (p) { return want.indexOf(p) > -1; };
    var guesses = heard.map(function (h) { return pieces(h, lang); });
    if (!guesses.length || !guesses[0].length) return "no";

    var others = words.filter(function (w) { return w !== target; })
      .map(function (w) { return forms(w, lang).filter(function (f) { return !isTarget(f); }); });
    var isOther = function (p) { return others.some(function (fs) { return fs.indexOf(p) > -1; }); };
    // Longest first, so "teddy bear" is a teddy bear and not a bear.
    var known = guesses[0].filter(function (p) { return isTarget(p) || isOther(p); })
      .sort(function (a, b) { return b.length - a.length || isTarget(b) - isTarget(a); });
    if (known.length) {
      var inside = known.slice(1).some(function (p) { return isTarget(p) && known[0].indexOf(p) < 0; });
      return isTarget(known[0]) || inside ? "exact" : "no";
    }
    if (guesses.some(function (g) { return g.some(isTarget); })) return "exact";

    var ok = guesses.some(function (g) {
      return g.some(function (p) {
        return want.some(function (f) {
          var d = distance(p, f);
          if (f.length < 3 || d > Math.max(1, Math.floor(f.length / 3))) return false;
          // Must sound more like the target than like any other word in the game.
          return others.every(function (fs) { return !fs.length || closest([p], fs) > d; });
        });
      });
    });
    return ok ? "close" : "no";
  }

  root.Match = { judge: judge, norm: norm };
})(typeof window === "undefined" ? globalThis : window);
