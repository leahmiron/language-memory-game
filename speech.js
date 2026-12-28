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

  // ---- Speaking ----
  // Every word has a recording made ahead: voice/<language>/<word>.mp3. It starts at once and
  // stops when told to. The voices of a Chromebook do neither: some need many seconds before
  // their first word, some never start, and one that was cancelled may still be heard later,
  // together with whatever replaced it. So a voice of the device speaks only when the recording
  // cannot be loaded, and a word never asks two of them.
  var speaking = null; // the word being read now
  var utterance = null; // what a voice of the device was asked to say
  var player = new Audio(); // one for all recordings: a phone lets it play once it was tapped
  if (root.speechSynthesis) root.speechSynthesis.getVoices(); // Chrome loads the list only when asked

  // The best voice the device has for a language. eSpeak sounds bad, but the Android voices of
  // a Chromebook may never start, so they come last.
  function deviceVoice(lang) {
    var want = LANGS[lang].tts, all = root.speechSynthesis ? root.speechSynthesis.getVoices() : [];
    function score(v) {
      var at = want.indexOf(v.lang.replace("_", "-"));
      var kind = /^Android /.test(v.name) ? 0 : /espeak/i.test(v.name) ? 1 : /natural|google/i.test(v.name) ? 3 : 2;
      return 100 * kind + (at < 0 ? 0 : 10 - at);
    }
    return all.filter(function (v) {
      return v.lang.split(/[-_]/)[0].toLowerCase() === lang;
    }).sort(function (a, b) { return score(b) - score(a); })[0];
  }

  function silence() {
    player.onplaying = player.onended = player.onerror = null;
    player.pause();
    if (utterance) root.speechSynthesis.cancel();
    utterance = null;
  }
  function stopSpeaking() {
    if (speaking) speaking.finish("stopped");
    silence();
  }
  function file(word, lang) { return "voice/" + lang + "/" + word.id.replace(/ /g, "-") + ".mp3"; }

  // Fetches the recordings of a round, so that they start at once.
  function prepare(words, lang) {
    words.forEach(function (w) { fetch(file(w, lang)).catch(function () {}); });
  }

  // Reads a word aloud, or twice with opts.twice. Resolves when it is over with { result, voice, ms }:
  // result is ok, silent (nothing started) or stopped, and ms is how long it took to start.
  function say(word, lang, opts) {
    var twice = !!(opts && opts.twice), key = lang + word.id + twice;
    // Pressing again must not send a voice that is about to start back to the beginning.
    if (speaking && speaking.waiting && speaking.key === key) return speaking.promise;
    stopListening();
    stopSpeaking();
    var me = speaking = { key: key, waiting: true };
    me.promise = new Promise(function (resolve) {
      var voice = "הקלטה", pressed = Date.now(), ms = 0, again = twice, timer;
      me.finish = function (result) {
        if (speaking !== me) return;
        speaking = null;
        clearTimeout(timer);
        resolve({ result: result, voice: voice, ms: ms });
      };
      function started() {
        if (speaking !== me) return;
        if (me.waiting) ms = Date.now() - pressed;
        me.waiting = false;
        clearTimeout(timer); // the end may never be reported
        timer = setTimeout(function () { me.finish("ok"); }, 5000);
      }

      function askDevice() {
        if (speaking !== me || !me.waiting || utterance) return;
        silence();
        clearTimeout(timer);
        var v = deviceVoice(lang), text = word.forms[lang][0];
        if (!v) { me.finish("silent"); return; }
        voice = v.name;
        // Alone, は (tooth) may be read as the particle "wa".
        if (text === "は") text = "歯";
        // Chrome drops the end event of an utterance that is garbage collected.
        var u = utterance = new SpeechSynthesisUtterance(twice ? text + ", " + text : text);
        u.voice = v;
        u.lang = v.lang;
        u.rate = 0.85;
        u.onstart = started;
        u.onend = function () { me.finish("ok"); };
        u.onerror = function () { me.finish(me.waiting ? "silent" : "ok"); };
        timer = setTimeout(function () { me.finish("silent"); }, 8000);
        // Chrome sometimes swallows a word spoken in the same tick as cancel().
        setTimeout(function () { if (utterance === u) root.speechSynthesis.speak(u); }, 60);
      }

      player.onplaying = started;
      player.onended = function () {
        if (!again) { me.finish("ok"); return; }
        again = false;
        setTimeout(function () { if (speaking === me) player.play().catch(function () {}); }, 300);
      };
      player.onerror = askDevice;
      player.src = file(word, lang);
      player.play().catch(askDevice);
      timer = setTimeout(askDevice, 4000);
    });
    return me.promise;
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
    stopSpeaking(); // a voice that starts late must not answer for the child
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
    LANGS: LANGS, say: say, listen: listen, askForMic: askForMic, prepare: prepare,
    stop: function () { stopListening(); stopSpeaking(); }, canListen: !!SR
  };
})(window);
