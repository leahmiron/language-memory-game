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
  // A Chromebook has up to four sets of voices for a language. The Android ones can take up to
  // a minute to start, or never start, so they come last, and so do the eSpeak ones, which sound
  // bad. Before them come recordings made ahead: voice/<language>/<word>.mp3. A voice that stays
  // silent gives its turn to the next one.
  var RECORDING = { name: "הקלטה" };
  var spoke = {};  // the voice that last spoke, per language
  var silent = {}; // how often a voice did not start, and how often its set did not, per language
  var mute = {};   // languages in which no voice started the last time

  // The set a voice belongs to. Higher is better.
  function voiceSet(v) {
    if (v === RECORDING) return 3;
    if (/espeak/i.test(v.name)) return 0;
    if (/^Android /.test(v.name)) return v.localService === false ? 1 : 2;
    return /natural|google/i.test(v.name) ? 5 : 4;
  }

  // The voices of a language, best first.
  function voicesFor(lang) {
    var want = LANGS[lang].tts, device = root.speechSynthesis ? root.speechSynthesis.getVoices() : [];
    function score(v) {
      var set = voiceSet(v), at = v.lang ? want.indexOf(v.lang.replace("_", "-")) : -1;
      // eSpeak sounds bad, so every other set gets two chances before it.
      var chances = (silent[lang + set] || 0) + (set ? 0 : 1);
      return (v.name === spoke[lang] ? 1e6 : 0) - 1000 * chances + 100 * set - 20 * (silent[v.name] || 0) + (at < 0 ? 0 : 10 - at);
    }
    return device.filter(function (v) {
      return v.lang.split(/[-_]/)[0].toLowerCase() === lang;
    }).concat(RECORDING).sort(function (a, b) { return score(b) - score(a); });
  }

  var speaking = null; // the word being read now
  var player = new Audio(); // one for all recordings: a phone lets it play once it was tapped
  function silence() {
    player.onplaying = player.onended = player.onerror = null;
    player.pause();
    if (root.speechSynthesis) root.speechSynthesis.cancel();
  }
  function stopSpeaking() {
    if (speaking) speaking.finish("stopped");
    silence();
  }
  function file(word, lang) { return "voice/" + lang + "/" + word.id.replace(/ /g, "-") + ".mp3"; }

  // Fetches the recordings of a round, if they will be used, so that they start at once.
  function prepare(words, lang) {
    if (voicesFor(lang)[0] === RECORDING) words.forEach(function (w) { fetch(file(w, lang)).catch(function () {}); });
  }

  // Reads a word aloud. Resolves when it is over with { result, voice, ms }: result is ok,
  // silent (no voice started) or stopped, and ms is how long the voice took to start.
  // opts: twice, thorough (try more voices), onVoice(name) before each try.
  function say(word, lang, opts) {
    opts = opts || {};
    var text = word.forms[lang][0], key = lang + word.id + !!opts.twice;
    // Alone, は (tooth) may be read as the particle "wa".
    if (text === "は") text = "歯";
    if (opts.twice) text += ", " + text;
    // Pressing again must not send a voice that is about to start back to the beginning.
    if (speaking && speaking.waiting && speaking.key === key) return speaking.promise;
    stopListening();
    stopSpeaking();
    var me = speaking = { key: key, waiting: true };
    me.promise = new Promise(function (resolve) {
      var tried = {}, tries = 0, voice = null, asked = 0, ms = 0, timer;
      var most = opts.thorough ? 4 : mute[lang] ? 1 : 2;

      me.finish = function (result) {
        if (speaking !== me) return;
        if (result === "stopped" && me.waiting && asked && Date.now() - asked > 1500) failed();
        speaking = null;
        clearTimeout(timer);
        resolve({ result: result, voice: voice ? voice.name : "", ms: ms });
      };
      function failed() {
        [voice.name, lang + voiceSet(voice)].forEach(function (k) { silent[k] = (silent[k] || 0) + 1; });
        if (spoke[lang] === voice.name) delete spoke[lang];
      }
      function started() {
        me.waiting = false;
        ms = Date.now() - asked;
        spoke[lang] = voice.name;
        silent[voice.name] = silent[lang + voiceSet(voice)] = 0;
        mute[lang] = false;
      }
      function skip() {
        failed();
        next();
      }
      function next() {
        clearTimeout(timer);
        var fresh = voicesFor(lang).filter(function (v) { return !tried[v.name]; })[0];
        if (!fresh || tries === most) {
          mute[lang] = true;
          timer = setTimeout(function () { me.finish("silent"); }, tries ? 0 : 300);
          return;
        }
        if (tries) silence();
        voice = fresh;
        tried[voice.name] = true;
        asked = 0;
        if (opts.onVoice) opts.onVoice(voice.name);
        var turn = me.turn = {}, again = opts.twice;
        var mine = function () { return speaking === me && me.turn === turn; };
        var start = function () {
          if (!mine()) return;
          if (me.waiting) started();
          clearTimeout(timer);
          timer = setTimeout(function () { me.finish("ok"); }, 1500 + text.length * 250);
        };
        var end = function () {
          if (!mine()) return;
          if (Date.now() - asked < 150) { skip(); return; } // no word is that short
          if (me.waiting) started();
          me.finish("ok");
        };
        var fail = function () {
          if (mine()) { if (me.waiting) skip(); else me.finish("ok"); }
        };
        timer = setTimeout(skip, tries++ || mute[lang] ? 2500 : 4000);
        if (voice === RECORDING) {
          asked = Date.now();
          player.src = file(word, lang);
          player.onplaying = start;
          player.onended = function () {
            if (again && mine()) { again = false; setTimeout(function () { if (mine()) player.play().catch(fail); }, 300); }
            else end();
          };
          player.onerror = fail;
          player.play().catch(fail);
          return;
        }
        var u = root._utterance = new SpeechSynthesisUtterance(text); // Chrome drops the end event if this is garbage collected
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 0.85;
        u.onstart = start;
        u.onend = end;
        u.onerror = fail;
        // Chrome sometimes swallows a word spoken in the same tick as cancel().
        setTimeout(function () {
          if (mine()) { asked = Date.now(); root.speechSynthesis.speak(u); }
        }, 60);
      }
      next();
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
    LANGS: LANGS, say: say, listen: listen, askForMic: askForMic, voicesFor: voicesFor, prepare: prepare,
    stop: function () { stopListening(); stopSpeaking(); }, canListen: !!SR
  };
})(window);
