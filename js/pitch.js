/* Pitch detection for a single guitar string, in the browser.
 *
 * McLeod pitch method (MPM): a normalized square difference function
 * (NSDF) over the audio frame, then the first key maximum above a share
 * of the highest one. Picking the first strong peak rather than the
 * highest avoids the octave errors a plain autocorrelation makes on a
 * guitar, whose second harmonic is often louder than the fundamental.
 * Source: P. McLeod and G. Wyvill, "A Smarter Way to Find Pitch",
 * ICMC 2005.
 *
 * detectPitch(buffer, sampleRate) -> { hz, clarity } or null when the
 * frame is silence or no clear pitch is found.
 */
(function (root) {
  'use strict';

  var MIN_HZ = 60;     // below low E (82 Hz) with room for a flat string
  var MAX_HZ = 1000;   // well above the open high E and its first frets
  var RMS_GATE = 0.01; // quieter than this is treated as silence
  var PEAK_SHARE = 0.9; // a key maximum must reach this share of the best
  var MIN_CLARITY = 0.8;

  function detectPitch(buf, sampleRate) {
    var n = buf.length;
    var i, tau;

    var rms = 0;
    for (i = 0; i < n; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / n);
    if (rms < RMS_GATE) return null;

    var minLag = Math.floor(sampleRate / MAX_HZ);
    var maxLag = Math.min(Math.floor(sampleRate / MIN_HZ), n - 1);

    // NSDF: 2 * acf(tau) / (sum x[i]^2 + x[i+tau]^2), in [-1, 1]
    var nsdf = new Float32Array(maxLag + 1);
    for (tau = 1; tau <= maxLag; tau++) {
      var acf = 0, m = 0;
      for (i = 0; i + tau < n; i++) {
        var a = buf[i], b = buf[i + tau];
        acf += a * b;
        m += a * a + b * b;
      }
      nsdf[tau] = m > 0 ? (2 * acf) / m : 0;
    }

    // Key maxima: the highest point of each positive run after the
    // first negative crossing.
    var peaks = [];
    var pos = 1;
    while (pos < maxLag && nsdf[pos] > 0) pos++;      // leave the lag-0 lobe
    while (pos < maxLag) {
      while (pos < maxLag && nsdf[pos] <= 0) pos++;   // skip the negative run
      var bestPos = -1, bestVal = -Infinity;
      while (pos < maxLag && nsdf[pos] > 0) {
        if (nsdf[pos] > bestVal) { bestVal = nsdf[pos]; bestPos = pos; }
        pos++;
      }
      if (bestPos >= minLag) peaks.push({ pos: bestPos, val: bestVal });
    }
    if (!peaks.length) return null;

    var highest = -Infinity;
    for (i = 0; i < peaks.length; i++) if (peaks[i].val > highest) highest = peaks[i].val;
    var chosen = null;
    for (i = 0; i < peaks.length; i++) {
      if (peaks[i].val >= PEAK_SHARE * highest) { chosen = peaks[i]; break; }
    }
    if (!chosen || chosen.val < MIN_CLARITY) return null;

    // Parabolic interpolation around the chosen lag for sub-sample precision.
    var p = chosen.pos;
    var period = p;
    if (p > 0 && p < maxLag) {
      var y0 = nsdf[p - 1], y1 = nsdf[p], y2 = nsdf[p + 1];
      var denom = y0 - 2 * y1 + y2;
      if (denom !== 0) period = p + 0.5 * (y0 - y2) / denom;
    }
    var hz = sampleRate / period;
    if (hz < MIN_HZ || hz > MAX_HZ) return null;
    return { hz: hz, clarity: chosen.val };
  }

  /* Music helpers. Equal temperament, A4 = 440 Hz:
   * f(n) = 440 * 2^(n/12), n = semitones from A4. */
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var HEBREW = ['דו', 'דו#', 'רה', 'רה#', 'מי', 'פה', 'פה#', 'סול', 'סול#', 'לה', 'לה#', 'סי'];

  function midiFromHz(hz) { return 69 + 12 * Math.log2(hz / 440); }
  function hzFromMidi(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function centsOff(hz, targetHz) { return 1200 * Math.log2(hz / targetHz); }
  function noteName(midi) {
    var m = Math.round(midi);
    return { letter: NAMES[((m % 12) + 12) % 12], hebrew: HEBREW[((m % 12) + 12) % 12], octave: Math.floor(m / 12) - 1 };
  }

  // Standard tuning, low to high: E2 A2 D3 G3 B3 E4 (MIDI 40 45 50 55 59 64).
  var STRINGS = [
    { n: 6, midi: 40 }, { n: 5, midi: 45 }, { n: 4, midi: 50 },
    { n: 3, midi: 55 }, { n: 2, midi: 59 }, { n: 1, midi: 64 }
  ].map(function (s) {
    var name = noteName(s.midi);
    return { n: s.n, midi: s.midi, hz: hzFromMidi(s.midi), letter: name.letter, hebrew: name.hebrew, octave: name.octave };
  });

  var api = { detectPitch: detectPitch, midiFromHz: midiFromHz, hzFromMidi: hzFromMidi,
              centsOff: centsOff, noteName: noteName, STRINGS: STRINGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GuitarPitch = api;
})(typeof self !== 'undefined' ? self : this);
