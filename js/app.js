/* Tabs, the shared microphone, the tuner, the holding checklist, the chords. Plain browser JS. */
(function () {
  'use strict';
  var P = window.GuitarPitch;
  var CH = window.GuitarChords;
  var Media = window.GuitarMedia;

  /* ---------- tabs ---------- */
  var TABS = ['hold', 'tune', 'chords', 'notes'];
  function closeDemoVideos() {
    Media.closeVideos();
    if (document.querySelector('.videos .video-frame')) renderVideos();
  }
  function showTab(name) {
    if (TABS.indexOf(name) < 0) name = 'tune';
    TABS.forEach(function (t) {
      document.getElementById('panel-' + t).classList.toggle('active', t === name);
      document.querySelector('nav.tabs a[data-tab="' + t + '"]').classList.toggle('active', t === name);
    });
    Mic.stop();  // leaving a screen stops listening
    closeDemoVideos();
  }
  window.addEventListener('hashchange', function () { showTab(location.hash.slice(1)); });

  /* ---------- shared microphone ----------
   * One listener at a time. start({fftSize, onFrame, onStop}) resolves once
   * audio flows; onFrame(buf, sampleRate) runs every animation frame. */
  var Mic = {
    ctx: null, analyser: null, stream: null, rafId: 0, wakeLock: null, buf: null, owner: null,
    on: function () { return !!this.ctx; },
    start: async function (opts) {
      this.stop();
      // Created inside the tap handler so iOS lets it run.
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      var src = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = opts.fftSize;
      this.analyser.smoothingTimeConstant = 0;
      src.connect(this.analyser);
      this.buf = new Float32Array(opts.fftSize);
      this.owner = opts;
      try { if (navigator.wakeLock) this.wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* optional */ }
      var self = this;
      (function tick() {
        self.rafId = requestAnimationFrame(tick);
        self.analyser.getFloatTimeDomainData(self.buf);
        opts.onFrame(self.buf, self.ctx.sampleRate);
      })();
    },
    stop: function () {
      if (this.rafId) cancelAnimationFrame(this.rafId); this.rafId = 0;
      if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); this.stream = null;
      if (this.ctx) this.ctx.close(); this.ctx = null;
      if (this.wakeLock) { this.wakeLock.release(); this.wakeLock = null; }
      this.analyser = null;
      var owner = this.owner; this.owner = null;
      if (owner && owner.onStop) owner.onStop();
    },
    explain: function (err) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'הדפדפן הזה לא נותן גישה למיקרופון. נסו Chrome או Safari מעודכנים.';
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) return 'אין הרשאה למיקרופון. אפשרו מיקרופון לאתר הזה בהגדרות הדפדפן ונסו שוב.';
      if (err && err.name === 'NotFoundError') return 'לא נמצא מיקרופון במכשיר.';
      return 'לא הצלחתי להפעיל את המיקרופון: ' + (err && err.message ? err.message : err);
    }
  };
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && Mic.on() && navigator.wakeLock && !Mic.wakeLock) {
      navigator.wakeLock.request('screen').then(function (w) { Mic.wakeLock = w; }).catch(function () {});
    }
  });
  window.addEventListener('pagehide', function () { Mic.stop(); });

  function median(arr) {
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  /* ---------- tuner ---------- */
  var IN_TUNE = 5, NEAR = 15, HISTORY = 6, MIN_VALID = 3, SILENCE_MS = 700;
  var els = {
    btn: document.getElementById('listenBtn'), status: document.getElementById('status'),
    letter: document.getElementById('noteLetter'), hebrew: document.getElementById('noteHebrew'),
    string: document.getElementById('noteString'), meter: document.getElementById('meter'),
    needle: document.getElementById('needle'), feedback: document.getElementById('feedback'),
    hz: document.getElementById('hz'), strings: document.getElementById('strings'), mode: document.getElementById('mode')
  };
  var history = [], lastValidAt = 0, lockedString = null, inTuneSince = 0, vibrated = false;

  P.STRINGS.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.dataset.n = s.n;
    b.innerHTML = '<b>' + s.letter + '</b><small>' + s.hebrew + '</small><small>' + s.n + '</small>';
    b.setAttribute('aria-label', 'מיתר ' + s.n + ' ' + s.hebrew);
    b.addEventListener('click', function () {
      lockedString = (lockedString && lockedString.n === s.n) ? null : s;
      inTuneSince = 0; vibrated = false;
      renderMode();
    });
    els.strings.appendChild(b);
  });

  function renderMode() {
    if (lockedString) {
      els.mode.innerHTML = 'מכוונים את מיתר ' + lockedString.n + ' (' + lockedString.hebrew + '). <button type="button" id="autoBtn">חזרה לזיהוי אוטומטי</button>';
      document.getElementById('autoBtn').addEventListener('click', function () { lockedString = null; renderMode(); });
    } else {
      els.mode.textContent = 'זיהוי אוטומטי: המערכת מנחשת איזה מיתר פרטת. אפשר ללחוץ על מיתר כדי לבחור אותו.';
    }
    markStrings(null);
  }
  function markStrings(target) {
    Array.prototype.forEach.call(els.strings.children, function (b) {
      var n = Number(b.dataset.n);
      b.classList.toggle('locked', !!lockedString && lockedString.n === n);
      b.classList.toggle('target', !lockedString && !!target && target.n === n);
    });
  }
  function nearestString(hz) {
    var best = null, bestAbs = Infinity;
    P.STRINGS.forEach(function (s) {
      var c = Math.abs(P.centsOff(hz, s.hz));
      if (c < bestAbs) { bestAbs = c; best = s; }
    });
    return best;
  }
  function setMeter(cents, cls) {
    var clamped = Math.max(-50, Math.min(50, cents));
    els.needle.style.transform = 'translateX(' + (clamped / 50 * (els.meter.clientWidth / 2 - 8)) + 'px)';
    els.meter.className = 'meter ' + cls;
    els.feedback.className = 'feedback ' + cls;
  }
  function clearTuner() {
    els.letter.innerHTML = '&nbsp;'; els.hebrew.innerHTML = '&nbsp;'; els.string.innerHTML = '&nbsp;';
    els.hz.innerHTML = '&nbsp;';
    setMeter(0, ''); markStrings(null);
    inTuneSince = 0; vibrated = false;
  }
  function showSilence() {
    clearTuner();
    els.feedback.textContent = 'לא שומעת צליל. לפרוט על מיתר אחד.';
  }
  function showReading(hz) {
    var target = lockedString || nearestString(hz);
    var cents = P.centsOff(hz, target.hz);
    var abs = Math.abs(cents);
    var cls = abs <= IN_TUNE ? 'good' : abs <= NEAR ? 'near' : 'far';
    els.letter.innerHTML = target.letter + '<sub>' + target.octave + '</sub>';
    els.hebrew.textContent = target.hebrew;
    els.string.textContent = 'מיתר ' + target.n;
    els.hz.innerHTML = '<span dir="ltr">' + hz.toFixed(1) + ' Hz</span>, <span dir="ltr">' +
      (cents >= 0 ? '+' : '') + cents.toFixed(0) + '</span> סנט';
    markStrings(target);
    setMeter(cents, cls);
    var now = performance.now();
    if (cls === 'good') {
      if (!inTuneSince) inTuneSince = now;
      var held = now - inTuneSince > 800;
      els.feedback.textContent = held ? 'מכוון! אפשר לעבור למיתר הבא.' : 'מכוון';
      if (held && !vibrated && navigator.vibrate) { navigator.vibrate(60); vibrated = true; }
    } else {
      inTuneSince = 0; vibrated = false;
      if (abs > 100) els.feedback.textContent = cents < 0 ? 'נמוך מאוד. אולי זה מיתר אחר?' : 'גבוה מאוד. אולי זה מיתר אחר?';
      else if (cents < 0) els.feedback.textContent = abs <= NEAR ? 'כמעט. עוד קצת למתוח' : 'נמוך. למתוח את המיתר';
      else els.feedback.textContent = abs <= NEAR ? 'כמעט. לשחרר קצת' : 'גבוה. לשחרר את המיתר';
    }
  }
  function tunerFrame(buf, sampleRate) {
    var r = P.detectPitch(buf, sampleRate);
    var now = performance.now();
    if (r) {
      history.push(r.hz);
      if (history.length > HISTORY) history.shift();
      lastValidAt = now;
    } else if (now - lastValidAt > SILENCE_MS) {
      history = [];
    }
    if (history.length >= MIN_VALID) showReading(median(history));
    else if (now - lastValidAt > SILENCE_MS) showSilence();
  }
  async function startTuner() {
    try {
      closeDemoVideos();
      history = []; lastValidAt = performance.now();
      els.status.textContent = '';
      await Mic.start({ fftSize: 4096, onFrame: tunerFrame, onStop: function () {
        els.btn.textContent = 'התחל להאזין'; els.btn.classList.remove('stop');
        clearTuner(); els.feedback.innerHTML = '&nbsp;';
      } });
      els.btn.textContent = 'עצור'; els.btn.classList.add('stop');
      els.feedback.textContent = 'מאזינה. לפרוט על מיתר אחד.';
    } catch (err) {
      Mic.stop();
      els.status.textContent = Mic.explain(err);
    }
  }
  els.btn.addEventListener('click', function () { if (Mic.on()) Mic.stop(); else startTuner(); });
  renderMode();

  /* ---------- holding stage: self-check kept in localStorage ---------- */
  var HOLD_KEY = 'guitar.hold.checks';
  var holdSteps = Array.prototype.slice.call(document.querySelectorAll('#holdSteps .step'));
  function loadJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; }
  }
  function saveJson(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* private mode */ }
  }
  function renderHold() {
    var checks = loadJson(HOLD_KEY);
    var all = holdSteps.length > 0;
    holdSteps.forEach(function (li) {
      var on = !!checks[li.dataset.step];
      li.classList.toggle('checked', on);
      li.querySelector('input').checked = on;
      if (!on) all = false;
    });
    document.getElementById('holdDone').hidden = !all;
    document.querySelector('nav.tabs a[data-tab="hold"]').classList.toggle('done', all);
  }
  holdSteps.forEach(function (li) {
    li.querySelector('input').addEventListener('change', function (e) {
      var checks = loadJson(HOLD_KEY);
      if (e.target.checked) checks[li.dataset.step] = true; else delete checks[li.dataset.step];
      saveJson(HOLD_KEY, checks);
      renderHold();
    });
  });
  renderHold();

  /* ---------- chords stage ---------- */
  var CHORDS_KEY = 'guitar.chords.done';
  var VOTES = 5, GOOD_VOTES = 3, HOLD_GOOD_MS = 1000;
  var cel = {
    grid: document.getElementById('chordGrid'), practice: document.getElementById('chordPractice'),
    title: document.getElementById('chordTitle'), diagram: document.getElementById('chordDiagram'),
    how: document.getElementById('chordHow'), btn: document.getElementById('chordListenBtn'),
    status: document.getElementById('chordStatus'), feedback: document.getElementById('chordFeedback'),
    chroma: document.getElementById('chroma')
  };
  var currentChord = null, votes = [], goodSince = 0, chordVibrated = false, lastHeardAt = 0;
  var PC_HEBREW = ['דו', 'דו#', 'רה', 'רה#', 'מי', 'פה', 'פה#', 'סול', 'סול#', 'לה', 'לה#', 'סי'];

  CH.CHORDS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = c.id;
    b.innerHTML = '<b>' + c.id + '</b><small>' + c.hebrew + '</small>';
    b.addEventListener('click', function () { selectChord(c); });
    cel.grid.appendChild(b);
  });
  for (var pc = 0; pc < 12; pc++) {
    var bar = document.createElement('div');
    bar.dataset.n = P.noteName(pc + 60).letter;
    cel.chroma.appendChild(bar);
  }

  function renderChordGrid() {
    var done = loadJson(CHORDS_KEY);
    var all = true;
    Array.prototype.forEach.call(cel.grid.children, function (b) {
      var d = !!done[b.dataset.id];
      b.classList.toggle('done', d);
      b.classList.toggle('current', !!currentChord && currentChord.id === b.dataset.id);
      if (!d) all = false;
    });
    document.querySelector('nav.tabs a[data-tab="chords"]').classList.toggle('done', all);
  }

  /* Chord diagram as SVG: strings 6..1 left to right, nut on top, four frets. */
  function diagramSvg(c) {
    var W = 240, left = 30, gap = 36, top = 44, fretH = 40;
    var s = '<svg viewBox="0 0 ' + W + ' 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="תרשים האקורד ' + c.id + '">';
    s += '<rect x="' + (left - 2) + '" y="' + (top - 4) + '" width="' + (gap * 5 + 4) + '" height="6" fill="#2b2118"/>';
    for (var k = 1; k <= 4; k++) s += '<line x1="' + left + '" y1="' + (top + k * fretH) + '" x2="' + (left + gap * 5) + '" y2="' + (top + k * fretH) + '" stroke="#b9ad9c" stroke-width="2"/>';
    for (var i = 0; i < 6; i++) {
      var x = left + i * gap;
      s += '<line x1="' + x + '" y1="' + top + '" x2="' + x + '" y2="' + (top + 4 * fretH) + '" stroke="#2b2118" stroke-width="' + (2.5 - i * 0.25) + '"/>';
      var f = c.frets[i], fg = c.fingers[i];
      if (f < 0) s += '<text x="' + x + '" y="' + (top - 14) + '" text-anchor="middle" font-size="18" fill="#c0392b">×</text>';
      else if (f === 0) s += '<circle cx="' + x + '" cy="' + (top - 19) + '" r="6" fill="none" stroke="#2b2118" stroke-width="2"/>';
      else {
        var y = top + (f - 0.5) * fretH;
        s += '<circle cx="' + x + '" cy="' + y + '" r="14" fill="#b5651d"/>';
        s += '<text x="' + x + '" y="' + (y + 6) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">' + fg + '</text>';
      }
      s += '<text x="' + x + '" y="' + (top + 4 * fretH + 22) + '" text-anchor="middle" font-size="13" fill="#6b5d50">' + (6 - i) + '</text>';
    }
    s += '</svg>';
    return s;
  }
  function describe(c) {
    var FING = ['', 'אצבע 1 (מורה)', 'אצבע 2 (אמה)', 'אצבע 3 (קמיצה)', 'אצבע 4 (זרת)'];
    var parts = [], muted = [];
    c.frets.forEach(function (f, i) {
      var n = P.STRINGS[i].n;
      if (f < 0) muted.push(n);
      else if (f > 0) parts.push(FING[c.fingers[i]] + ' על מיתר ' + n + ' בסריג ' + f);
    });
    var t = parts.join(', ') + '.';
    if (muted.length) t += ' מיתר ' + muted.join(' ו-') + ' לא מנגנים.';
    return t;
  }
  function selectChord(c) {
    currentChord = c;
    votes = []; goodSince = 0; chordVibrated = false;
    cel.practice.hidden = false;
    cel.title.textContent = c.id + ' · ' + c.hebrew;
    cel.diagram.innerHTML = diagramSvg(c);
    cel.how.textContent = describe(c);
    closeDemoVideos();
    Media.showChord(c.id);
    cel.feedback.className = 'feedback';
    cel.feedback.innerHTML = Mic.on() ? 'מאזינה. לפרוט על האקורד.' : '&nbsp;';
    renderChordGrid();
    Array.prototype.forEach.call(cel.chroma.children, function (bar, i) {
      bar.classList.toggle('tone', c.pcs.indexOf(i) >= 0);
      bar.style.height = '2px';
    });
    cel.practice.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function chordFeedback(cls, text) {
    cel.feedback.className = 'feedback ' + cls;
    cel.feedback.textContent = text;
  }
  function chordFrame(buf, sampleRate) {
    if (!currentChord) return;
    var an = CH.analyze(buf, sampleRate);
    var now = performance.now();
    if (!an) {
      if (now - lastHeardAt > SILENCE_MS) {
        votes = []; goodSince = 0; chordVibrated = false;
        chordFeedback('', 'לא שומעת צליל. לפרוט על כל המיתרים יחד.');
        Array.prototype.forEach.call(cel.chroma.children, function (bar) { bar.style.height = '2px'; });
      }
      return;
    }
    lastHeardAt = now;
    Array.prototype.forEach.call(cel.chroma.children, function (bar, i) {
      bar.style.height = Math.max(2, an.shares[i] * 100) + '%';
    });
    var j = CH.judge(an, currentChord);
    votes.push(j);
    if (votes.length > VOTES) votes.shift();
    var goods = votes.filter(function (v) { return v.good; }).length;
    if (goods >= GOOD_VOTES) {
      if (!goodSince) goodSince = now;
      if (now - goodSince > HOLD_GOOD_MS) {
        chordFeedback('good', 'מעולה! ' + currentChord.id + ' נשמע נקי. האקורד סומן כנלמד.');
        var done = loadJson(CHORDS_KEY);
        if (!done[currentChord.id]) { done[currentChord.id] = true; saveJson(CHORDS_KEY, done); renderChordGrid(); }
        if (!chordVibrated && navigator.vibrate) { navigator.vibrate(60); chordVibrated = true; }
      } else {
        chordFeedback('good', 'נכון! ' + currentChord.id);
      }
      return;
    }
    goodSince = 0; chordVibrated = false;
    if (votes.length < GOOD_VOTES) return;  // wait for a few frames before complaining
    // The most recent judgement carries the specifics.
    if (j.soundsLike) chordFeedback('far', 'זה נשמע כמו ' + j.soundsLike.id + ' ולא ' + currentChord.id + '.');
    else if (j.missing.length) {
      var pcM = j.missing[0];
      var strs = CH.stringsForPc(currentChord, pcM);
      chordFeedback('near', 'חסר הצליל ' + PC_HEBREW[pcM] + '. לבדוק את מיתר ' + strs.join(' או ') + '.');
    } else if (j.extra.length) {
      var muted = [];
      currentChord.frets.forEach(function (f, i) { if (f < 0) muted.push(P.STRINGS[i].n); });
      chordFeedback('near', 'נשמע צליל שלא שייך: ' + PC_HEBREW[j.extra[0]] + '. ' +
        (muted.length ? 'אולי מיתר ' + muted.join(' או ') + ' צריך להישאר שקט, או ' : 'אולי ') + 'אצבע על סריג לא נכון.');
    } else chordFeedback('near', 'כמעט. לפרוט שוב על כל המיתרים יחד, בכוח שווה.');
  }
  async function startChords() {
    if (!currentChord) { cel.status.textContent = 'קודם בוחרים אקורד.'; return; }
    try {
      closeDemoVideos();
      votes = []; goodSince = 0; lastHeardAt = performance.now();
      cel.status.textContent = '';
      await Mic.start({ fftSize: 16384, onFrame: chordFrame, onStop: function () {
        cel.btn.textContent = 'התחל להאזין'; cel.btn.classList.remove('stop');
        cel.feedback.className = 'feedback'; cel.feedback.innerHTML = '&nbsp;';
      } });
      cel.btn.textContent = 'עצור'; cel.btn.classList.add('stop');
      chordFeedback('', 'מאזינה. לפרוט על האקורד.');
    } catch (err) {
      Mic.stop();
      cel.status.textContent = Mic.explain(err);
    }
  }
  cel.btn.addEventListener('click', function () { if (Mic.on()) Mic.stop(); else startChords(); });
  renderChordGrid();

  /* ---------- help videos: YouTube embeds that load only when tapped ----------
   * Each entry: id, what it shows (Hebrew), the video's own title and channel for credit. */
  var VIDEOS = {
    hold: [
      { id: 'dYC9awwT_YQ', what: 'איך יושבים, מחזיקים וממקמים גיטרה קלאסית. אותו מורה שכתב את המקור של הצעדים למעלה.', title: 'Classical Guitar Position Lesson: How to Sit, Hold and Position a Classical Guitar', by: 'This is Classical Guitar' },
      { id: 'gOxJd7xvvdk', what: 'תנוחה, ישיבה והדום לגיטרה קלאסית, עם הדגמה.', title: 'Classical Guitar Posture, Seating, & Footstool Technique', by: 'NBN GUITAR' }
    ],
    tune: [
      { id: 'NaHtxmsC_gs', what: 'כיוון גיטרה קלאסית וחשמלית בעזרת אפליקציה, בעברית.', title: 'איך לכוון גיטרה בקלות! עם אפליקציה (קלאסית - חשמלית)', by: 'offbeat music' },
      { id: '8FOPQrQSJN0', what: 'טיפ קצר בעברית על כיוון הגיטרה.', title: 'טיפ 2 איך לכוון גיטרה || 100 הטיפים לנגינת גיטרה', by: 'יונתן גלפנד' }
    ],
    chords: [
      { id: 'R_qmvyUDvEc', what: 'שבעת האקורדים הראשונים, בדיוק אלה שבדף הזה. באנגלית, עם הדגמה ברורה של האצבעות.', title: 'First 7 Chords To Learn on Guitar', by: 'Andy Guitar' },
      { id: 'veFOlfda3e4', what: 'איך מנגנים את האקורד הראשון, בעברית.', title: 'לימודי גיטרה למתחילים בחינם | איך לנגן את האקורד הראשון בגיטרה', by: 'פיני אלקיים' },
      { id: 'XM29-XYc5dk', what: 'איך לזכור כל אקורד, בעברית.', title: 'אקורדים לגיטרה | ככה תזכרו כל אקורד על הגיטרה', by: 'Uri Baranes' }
    ]
  };
  function renderVideos() {
    Array.prototype.forEach.call(document.querySelectorAll('.videos[data-stage]'), function (box) {
      var list = VIDEOS[box.dataset.stage] || [];
      var h = '<h3>סרטוני עזר</h3><p class="muted small">לוחצים על סרטון כדי לטעון אותו מ-YouTube.</p>';
      list.forEach(function (v) {
        h += '<div class="video" data-id="' + v.id + '">' +
          '<button type="button" class="video-poster" aria-label="נגן: ' + v.title.replace(/"/g, '&quot;') + '">' +
            '<img loading="lazy" src="https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg" alt="">' +
            '<span class="play" aria-hidden="true"></span></button>' +
          '<p class="video-what">' + v.what + '</p>' +
          '<p class="video-credit"><a href="https://www.youtube.com/watch?v=' + v.id + '" target="_blank" rel="noopener">' + v.title + '</a> · ' + v.by + '</p>' +
        '</div>';
      });
      box.innerHTML = h;
      Array.prototype.forEach.call(box.querySelectorAll('.video-poster'), function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.parentNode.dataset.id;
          closeDemoVideos();
          Mic.stop();
          // Closing an older general player can recreate the poster.
          var wrap = box.querySelector('.video[data-id="' + id + '"]');
          btn = wrap.querySelector('.video-poster');
          var frame = document.createElement('iframe');
          frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
          frame.title = btn.getAttribute('aria-label');
          frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
          frame.allowFullscreen = true;
          frame.className = 'video-frame';
          wrap.replaceChild(frame, btn);
        });
      });
    });
  }
  renderVideos();
  Media.init(function () { closeDemoVideos(); Mic.stop(); });

  showTab(location.hash.slice(1));
})();
