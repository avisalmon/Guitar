/* Chord listening: does the strummed chord contain the notes it should?
 *
 * Deterministic: a Hann-windowed FFT of the microphone frame, folded into
 * a 12-bin chroma (energy per pitch class, C..B), then compared with the
 * chord's pitch classes. The verdict names what is missing or what does
 * not belong, and which chord it sounds like instead.
 *
 * Pure code: no DOM, no Web Audio, so Node can test it on synthetic chords.
 */
(function (root) {
  'use strict';
  var P = root.GuitarPitch || (typeof require === 'function' ? require('./pitch.js') : null);

  var LOW_HZ = 70, HIGH_HZ = 1100;  // chroma range: fundamentals of the open strings and the first frets, plus a few harmonics
  var RMS_GATE = 0.01;
  var GOOD_SHARE = 0.85;   // share of energy that must sit on chord tones
  var PRESENT_SHARE = 0.01; // a string's fundamental must carry this share of the energy to count as heard
  var PRESENT_CENTS = 45;   // how far from the expected pitch a fundamental may sit
  var EXTRA_SHARE = 0.10;   // a non-chord tone with more than this share "does not belong"

  /* Open chords. frets: per string 6..1, -1 = not played, 0 = open.
   * fingers: 1 index, 2 middle, 3 ring, 4 little. */
  var CHORDS = [
    { id: 'Em', hebrew: 'מי מינור',   frets: [0, 2, 2, 0, 0, 0],   fingers: [0, 2, 3, 0, 0, 0] },
    { id: 'Am', hebrew: 'לה מינור',   frets: [-1, 0, 2, 2, 1, 0],  fingers: [0, 0, 2, 3, 1, 0] },
    { id: 'E',  hebrew: "מי מז'ור",   frets: [0, 2, 2, 1, 0, 0],   fingers: [0, 2, 3, 1, 0, 0] },
    { id: 'A',  hebrew: "לה מז'ור",   frets: [-1, 0, 2, 2, 2, 0],  fingers: [0, 0, 1, 2, 3, 0] },
    { id: 'D',  hebrew: "רה מז'ור",   frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2] },
    { id: 'C',  hebrew: "דו מז'ור",   frets: [-1, 3, 2, 0, 1, 0],  fingers: [0, 3, 2, 0, 1, 0] },
    { id: 'G',  hebrew: "סול מז'ור",  frets: [3, 2, 0, 0, 0, 3],   fingers: [2, 1, 0, 0, 0, 3] }
  ];
  CHORDS.forEach(function (c) {
    c.midis = [];
    c.pcs = [];
    c.frets.forEach(function (f, i) {
      if (f < 0) return;
      var midi = P.STRINGS[i].midi + f;   // STRINGS is ordered 6..1 like frets
      c.midis.push(midi);
      var pc = midi % 12;
      if (c.pcs.indexOf(pc) < 0) c.pcs.push(pc);
    });
  });

  /* In-place iterative radix-2 FFT. re/im are Float32Array of length n (power of 2). */
  function fft(re, im) {
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (var s = 0; s < n; s += len) {
        var cr = 1, ci = 0;
        for (var k = 0; k < len / 2; k++) {
          var a = s + k, b = s + k + len / 2;
          var xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
          var ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
  }

  /* One frame analysed: shares per pitch class, and the spectral peaks.
   * Returns null on silence. */
  function analyze(buf, sampleRate) {
    var n = buf.length;
    var rms = 0, i;
    for (i = 0; i < n; i++) rms += buf[i] * buf[i];
    if (Math.sqrt(rms / n) < RMS_GATE) return null;

    var re = new Float32Array(n), im = new Float32Array(n);
    for (i = 0; i < n; i++) re[i] = buf[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
    fft(re, im);

    var out = new Float64Array(12);
    var peaks = [];
    var binHz = sampleRate / n;
    var lo = Math.ceil(LOW_HZ / binHz), hi = Math.floor(HIGH_HZ / binHz);
    var rawTotal = 0;
    for (i = lo; i <= hi; i++) {
      var power = re[i] * re[i] + im[i] * im[i];
      // Only spectral peaks count, so leakage skirts do not smear into neighbours.
      var pl = re[i - 1] * re[i - 1] + im[i - 1] * im[i - 1];
      var pr = re[i + 1] * re[i + 1] + im[i + 1] * im[i + 1];
      if (power < pl || power < pr) continue;
      // Parabolic refinement of the peak frequency.
      var d = (pl - pr) / (2 * (pl - 2 * power + pr) || 1);
      var f = (i + (isFinite(d) ? d : 0)) * binHz;
      peaks.push({ hz: f, power: power });
      rawTotal += power;
      var weight = f < 400 ? 1 : Math.max(0.25, 1 - (f - 400) / 1000); // higher harmonics count less
      var pc = ((Math.round(P.midiFromHz(f)) % 12) + 12) % 12;
      out[pc] += power * weight;
    }
    var total = 0;
    for (i = 0; i < 12; i++) total += out[i];
    if (total <= 0) return null;
    for (i = 0; i < 12; i++) out[i] /= total;  // shares, sum to 1
    peaks.forEach(function (pk) { pk.share = pk.power / rawTotal; });
    return { shares: out, peaks: peaks };
  }

  /* Is a fundamental at this MIDI note present among the peaks? */
  function heard(an, midi) {
    var target = P.hzFromMidi(midi);
    for (var i = 0; i < an.peaks.length; i++) {
      var pk = an.peaks[i];
      if (pk.share >= PRESENT_SHARE && Math.abs(P.centsOff(pk.hz, target)) <= PRESENT_CENTS) return true;
    }
    return false;
  }

  function scoreChord(an, chord) {
    var ch = an.shares;
    var inChord = 0, missing = [], extra = [];
    var pc;
    for (pc = 0; pc < 12; pc++) {
      if (chord.pcs.indexOf(pc) >= 0) inChord += ch[pc];
      else if (ch[pc] > EXTRA_SHARE) extra.push(pc);
    }
    // A chord tone is missing when none of the strings that should sound it is heard.
    chord.pcs.forEach(function (p) {
      var any = chord.midis.some(function (m) { return m % 12 === p && heard(an, m); });
      if (!any) missing.push(p);
    });
    return { share: inChord, missing: missing, extra: extra };
  }

  /* Judge one analysed frame against a target chord. */
  function judge(an, chord) {
    var s = scoreChord(an, chord);
    var good = s.share >= GOOD_SHARE && s.missing.length === 0;
    var best = null, bestShare = -1;
    CHORDS.forEach(function (c) {
      var t = scoreChord(an, c);
      var v = t.share - 0.1 * t.missing.length;
      if (v > bestShare) { bestShare = v; best = { chord: c, share: t.share, missing: t.missing }; }
    });
    var soundsLike = (!good && best && best.chord.id !== chord.id && best.share >= GOOD_SHARE && best.missing.length === 0) ? best.chord : null;
    return { good: good, share: s.share, missing: s.missing, extra: s.extra, soundsLike: soundsLike };
  }

  /* Strings of the chord that produce a given pitch class (for the hint). */
  function stringsForPc(chord, pc) {
    var out = [];
    chord.frets.forEach(function (f, i) {
      if (f >= 0 && (P.STRINGS[i].midi + f) % 12 === pc) out.push(P.STRINGS[i].n);
    });
    return out;
  }

  var api = { CHORDS: CHORDS, analyze: analyze, judge: judge, stringsForPc: stringsForPc, fft: fft, NAMES: P.noteName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GuitarChords = api;
})(typeof self !== 'undefined' ? self : this);
