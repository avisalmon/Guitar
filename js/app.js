/* Tabs + the tuner screen. Plain browser JS, no build step. */
(function () {
  'use strict';
  var P = window.GuitarPitch;

  /* ---------- tabs ---------- */
  var TABS = ['hold', 'tune', 'chords', 'notes'];
  function showTab(name) {
    if (TABS.indexOf(name) < 0) name = 'tune';
    TABS.forEach(function (t) {
      document.getElementById('panel-' + t).classList.toggle('active', t === name);
      document.querySelector('nav.tabs a[data-tab="' + t + '"]').classList.toggle('active', t === name);
    });
  }
  window.addEventListener('hashchange', function () { showTab(location.hash.slice(1)); });
  showTab(location.hash.slice(1));

  /* ---------- tuner ---------- */
  var IN_TUNE = 5;    // cents either side that counts as in tune
  var NEAR = 15;      // cents either side shown as "almost"
  var HISTORY = 6;    // readings kept for the median
  var MIN_VALID = 3;  // valid readings needed before showing a note
  var SILENCE_MS = 700;

  var els = {
    btn: document.getElementById('listenBtn'), status: document.getElementById('status'),
    letter: document.getElementById('noteLetter'), hebrew: document.getElementById('noteHebrew'),
    string: document.getElementById('noteString'), meter: document.getElementById('meter'),
    needle: document.getElementById('needle'), feedback: document.getElementById('feedback'),
    hz: document.getElementById('hz'), strings: document.getElementById('strings'), mode: document.getElementById('mode')
  };

  var audioCtx = null, analyser = null, stream = null, rafId = 0, wakeLock = null;
  var buf = null;
  var history = [];
  var lastValidAt = 0;
  var lockedString = null;   // null = automatic (nearest string)
  var inTuneSince = 0;
  var vibrated = false;

  // String buttons, left to right: 6 (low E) .. 1 (high E), like looking at the headstock.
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

  function median(arr) {
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function setMeter(cents, cls) {
    var clamped = Math.max(-50, Math.min(50, cents));
    // Meter is drawn left-to-right: low on the left, high on the right.
    els.needle.style.transform = 'translateX(' + (clamped / 50 * (els.meter.clientWidth / 2 - 8)) + 'px)';
    els.meter.className = 'meter ' + cls;
    els.feedback.className = 'feedback ' + cls;
  }

  function showSilence() {
    els.letter.innerHTML = '&nbsp;'; els.hebrew.innerHTML = '&nbsp;'; els.string.innerHTML = '&nbsp;';
    els.hz.innerHTML = '&nbsp;';
    els.feedback.textContent = 'לא שומעת צליל. לפרוט על מיתר אחד.';
    setMeter(0, '');
    markStrings(null);
    inTuneSince = 0; vibrated = false;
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
      if (abs > 100) {
        els.feedback.textContent = cents < 0 ? 'נמוך מאוד. אולי זה מיתר אחר?' : 'גבוה מאוד. אולי זה מיתר אחר?';
      } else if (cents < 0) {
        els.feedback.textContent = abs <= NEAR ? 'כמעט. עוד קצת למתוח' : 'נמוך. למתוח את המיתר';
      } else {
        els.feedback.textContent = abs <= NEAR ? 'כמעט. לשחרר קצת' : 'גבוה. לשחרר את המיתר';
      }
    }
  }

  function tick() {
    rafId = requestAnimationFrame(tick);
    analyser.getFloatTimeDomainData(buf);
    var r = P.detectPitch(buf, audioCtx.sampleRate);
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

  function setStatus(msg) { els.status.textContent = msg || ''; }

  async function start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('הדפדפן הזה לא נותן גישה למיקרופון. נסו Chrome או Safari מעודכנים.');
      return;
    }
    try {
      // Created inside the tap handler so iOS lets it run.
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      var src = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0;
      src.connect(analyser);
      buf = new Float32Array(analyser.fftSize);
      history = []; lastValidAt = performance.now();
      setStatus('');
      els.btn.textContent = 'עצור';
      els.btn.classList.add('stop');
      els.feedback.textContent = 'מאזינה. לפרוט על מיתר אחד.';
      try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* optional */ }
      tick();
    } catch (err) {
      stop();
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        setStatus('אין הרשאה למיקרופון. אפשרו מיקרופון לאתר הזה בהגדרות הדפדפן ונסו שוב.');
      } else if (err && err.name === 'NotFoundError') {
        setStatus('לא נמצא מיקרופון במכשיר.');
      } else {
        setStatus('לא הצלחתי להפעיל את המיקרופון: ' + (err && err.message ? err.message : err));
      }
    }
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId); rafId = 0;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null;
    if (audioCtx) audioCtx.close(); audioCtx = null;
    if (wakeLock) { wakeLock.release(); wakeLock = null; }
    analyser = null; history = [];
    els.btn.textContent = 'התחל להאזין';
    els.btn.classList.remove('stop');
    els.letter.innerHTML = '&nbsp;'; els.hebrew.innerHTML = '&nbsp;'; els.string.innerHTML = '&nbsp;';
    els.hz.innerHTML = '&nbsp;'; els.feedback.innerHTML = '&nbsp;';
    setMeter(0, ''); markStrings(null);
  }

  els.btn.addEventListener('click', function () { if (audioCtx) stop(); else start(); });
  document.addEventListener('visibilitychange', function () {
    // Re-acquire the wake lock when the page comes back.
    if (!document.hidden && audioCtx && navigator.wakeLock && !wakeLock) {
      navigator.wakeLock.request('screen').then(function (w) { wakeLock = w; }).catch(function () {});
    }
  });
  window.addEventListener('pagehide', stop);

  renderMode();

  /* ---------- holding stage: self-check kept in localStorage ---------- */
  var HOLD_KEY = 'guitar.hold.checks';
  var holdSteps = Array.prototype.slice.call(document.querySelectorAll('#holdSteps .step'));
  function loadChecks() {
    try { return JSON.parse(localStorage.getItem(HOLD_KEY) || '{}'); } catch (e) { return {}; }
  }
  function renderHold() {
    var checks = loadChecks();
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
      var checks = loadChecks();
      if (e.target.checked) checks[li.dataset.step] = true; else delete checks[li.dataset.step];
      try { localStorage.setItem(HOLD_KEY, JSON.stringify(checks)); } catch (err) { /* private mode */ }
      renderHold();
    });
  });
  renderHold();
})();
