// Reading words aloud and listening to the child.
// Rule that fixes the old timing problem: the game never speaks and listens at the
// same time, and "listening" is shown only once the microphone is really open.
(function (root) {
  var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
  var ANDROID = /Android/.test(navigator.userAgent); // continuous listening is unreliable there
  var LANGS = {
    en: { name: "English", he: "אנגלית", tts: ["en-US", "en-GB"], stt: ["en-US"] },
    fr: { name: "Français", he: "צרפתית", tts: ["fr-FR"], stt: ["fr-FR"] },
    es: { name: "Español", he: "ספרדית", tts: ["es-ES", "es-US"], stt: ["es-ES"] },
    ru: { name: "Русский", he: "רוסית", tts: ["ru-RU"], stt: ["ru-RU"] },
    ko: { name: "한국어", he: "קוריאנית", tts: ["ko-KR"], stt: ["ko-KR"] },
    // Spoken Arabic: Levantine recognition where the browser has it.
    ar: { name: "العربية", he: "ערבית", flag: "🌙", tts: ["ar-LB", "ar-JO", "ar-IL"], stt: ["ar-IL", "ar-LB", "ar-SA"] },
    ja: { name: "日本語", he: "יפנית", tts: ["ja-JP"], stt: ["ja-JP"] }
  };
  var sttPick = {}; // which entry of `stt` works, per language

  function voiceFor(lang) {
    if (!root.speechSynthesis) return null;
    var all = root.speechSynthesis.getVoices(), want = LANGS[lang].tts, best = null, score = -1;
    all.forEach(function (v) {
      var code = v.lang.replace("_", "-");
      if (code.slice(0, 2).toLowerCase() !== lang) return;
      var at = want.indexOf(code);
      var s = (at < 0 ? 0 : 10 - at) + (/natural|google/i.test(v.name) ? 3 : 0);
      if (s > score) { score = s; best = v; }
    });
    return best;
  }

  var speaking = null; // finishes the current speech early
  function stopSpeaking() {
    if (speaking) speaking();
    if (root.speechSynthesis) root.speechSynthesis.cancel();
  }

  // Resolves when the word has finished playing, or soon after if the browser
  // never reports the end.
  function say(text, lang, twice) {
    // Alone, は (tooth) may be read as the particle "wa".
    if (text === "は") text = "歯";
    if (twice) text += ", " + text;
    stopListening();
    stopSpeaking();
    return new Promise(function (resolve) {
      var voice = voiceFor(lang), timer;
      var done = function () {
        if (speaking !== done) return;
        speaking = null;
        clearTimeout(timer);
        resolve();
      };
      speaking = done;
      if (!voice) { timer = setTimeout(done, 300); return; }
      var u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.85;
      u.onstart = function () {
        clearTimeout(timer);
        timer = setTimeout(done, 1500 + text.length * 250);
      };
      u.onend = u.onerror = done;
      root._utterance = u; // Chrome drops the end event if this is garbage collected
      timer = setTimeout(done, 4000);
      // Chrome sometimes swallows a word spoken in the same tick as cancel().
      setTimeout(function () { if (speaking === done) root.speechSynthesis.speak(u); }, 60);
    });
  }

  var session = null;
  function stopListening() { if (session) session.finish({ result: "cancelled" }); }

  // Listens for one answer. opts: lang, judge(guesses), onState("opening"|"listening"|"hearing"), patient.
  // Resolves with { result, heard }, where result is one of: ok, wrong, silence,
  // unclear (a sound but no word), denied, unsupported, offline, broken, cancelled.
  //
  // Chrome stops listening half a second after the first sound. For a word of one syllable
  // it then often ends without any answer. A patient microphone stays open until a word
  // comes back. It is for short words, and for any word after an end without an answer.
  function listen(opts) {
    stopListening();
    if (!SR) return Promise.resolve({ result: "unsupported" });
    return new Promise(function (resolve) {
      var me = { over: false }, rec = null, watchdog, early, noWord, failures = 0, blanks = opts.patient ? 1 : 0;
      var limit = setTimeout(function () { me.finish({ result: "silence" }); }, opts.wait || 20000);
      session = me;
      me.finish = function (r) {
        if (me.over) return;
        me.over = true;
        clearTimeout(limit); clearTimeout(watchdog); clearTimeout(early); clearTimeout(noWord);
        if (session === me) session = null;
        if (rec) { try { rec.abort(); } catch (e) { /* already stopped */ } }
        resolve(r);
      };

      // A sound was heard, but no word came back.
      function blank() {
        if (++blanks > 1) { me.finish({ result: "unclear" }); return; }
        opts.onState("opening");
        setTimeout(open, 250);
      }

      function open() {
        if (me.over) return;
        var codes = LANGS[opts.lang].stt, r = rec = new SR(), live = false, sound = false, lastInterim = null;
        var mine = function () { return !me.over && rec === r; };
        r.lang = codes[sttPick[opts.lang] || 0];
        r.interimResults = true;
        r.maxAlternatives = 10;
        r.continuous = blanks > 0 && !ANDROID;
        opts.onState("opening");
        r.onaudiostart = function () {
          if (!mine()) return;
          live = true;
          failures = 0;
          clearTimeout(watchdog);
          opts.onState("listening");
        };
        r.onspeechstart = function () {
          if (!mine()) return;
          sound = true;
          opts.onState("hearing");
          if (r.continuous) noWord = setTimeout(function () { if (mine() && !lastInterim) blank(); }, 3000);
        };
        r.onresult = function (e) {
          if (!mine()) return;
          clearTimeout(early);
          var last = e.results.length - 1, res = e.results[last], start = "", guesses = [], i;
          // One answer may arrive in parts.
          for (i = e.resultIndex || 0; i < last; i++) start += e.results[i][0].transcript;
          for (i = 0; i < res.length; i++) guesses.push(start + res[i].transcript);
          if (!guesses.length || !guesses[0].trim()) return;
          lastInterim = guesses;
          var verdict = opts.judge(guesses);
          var answer = function () { me.finish({ result: verdict === "no" ? "wrong" : "ok", heard: guesses[0].trim() }); };
          if (res.isFinal) answer();
          // Right already: answer quickly, unless the word is still growing (car → carrot).
          else if (verdict === "exact") early = setTimeout(answer, 450);
          // A patient microphone may take long to call an answer final.
          else if (r.continuous) early = setTimeout(answer, 1500);
        };
        r.onerror = function (e) {
          if (!mine()) return;
          sound = false; // it ended because of the error, not for lack of a word
          if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") {
            me.finish({ result: "denied" });
          } else if (e.error === "network") {
            if (++failures > 2) me.finish({ result: "offline" });
          } else if (e.error === "language-not-supported") {
            var next = (sttPick[opts.lang] || 0) + 1;
            if (next < codes.length) sttPick[opts.lang] = next;
            else me.finish({ result: "unsupported" });
          }
          // no-speech and aborted: onend opens the microphone again.
        };
        r.onend = function () {
          if (!mine()) return;
          clearTimeout(watchdog);
          clearTimeout(noWord);
          // Some browsers end without ever sending a final result.
          if (lastInterim) {
            var v = opts.judge(lastInterim);
            me.finish({ result: v === "no" ? "wrong" : "ok", heard: lastInterim[0].trim() });
            return;
          }
          if (sound) { blank(); return; }
          opts.onState("opening");
          setTimeout(open, 250);
        };
        clearTimeout(watchdog);
        watchdog = setTimeout(function () {
          if (!mine() || live) return;
          rec = null;
          try { r.abort(); } catch (e) { /* already stopped */ }
          if (++failures > 2) me.finish({ result: "broken" });
          else setTimeout(open, 250);
        }, 4000);
        try { r.start(); } catch (e) { me.finish({ result: "broken" }); }
      }
      open();
    });
  }

  // Asks for the microphone before the game starts, so the permission prompt
  // does not eat the child's first turn. Resolves true if allowed.
  function askForMic() {
    if (!SR) return Promise.resolve(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(true);
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      return true;
    }, function () { return false; });
  }

  root.Speech = {
    LANGS: LANGS, say: say, listen: listen, askForMic: askForMic, voiceFor: voiceFor,
    stop: function () { stopListening(); stopSpeaking(); }, canListen: !!SR
  };
})(window);
