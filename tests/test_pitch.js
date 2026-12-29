// node tests/test_pitch.js
// Synthetic guitar-like tones at the six open-string frequencies.
const P = require('../js/pitch.js');
const assert = require('assert');

function tone(hz, sampleRate, n, harmonics, noise) {
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let v = 0;
    harmonics.forEach((amp, k) => { v += amp * Math.sin(2 * Math.PI * hz * (k + 1) * t); });
    v += (Math.random() * 2 - 1) * (noise || 0);
    buf[i] = v * 0.3;
  }
  return buf;
}

let failures = 0;
function check(label, hz, sampleRate, harmonics, noise, tolCents) {
  const r = P.detectPitch(tone(hz, sampleRate, 4096, harmonics, noise), sampleRate);
  const cents = r ? P.centsOff(r.hz, hz) : NaN;
  const ok = r && Math.abs(cents) <= tolCents;
  if (!ok) failures++;
  console.log((ok ? 'ok  ' : 'FAIL') + ' ' + label + ': target ' + hz.toFixed(2) + ' got ' +
    (r ? r.hz.toFixed(2) + ' (' + cents.toFixed(1) + ' cents, clarity ' + r.clarity.toFixed(2) + ')' : 'null'));
}

for (const sr of [44100, 48000]) {
  for (const s of P.STRINGS) {
    check(`string ${s.n} ${s.letter}${s.octave} clean @${sr}`, s.hz, sr, [1], 0, 1);
    check(`string ${s.n} ${s.letter}${s.octave} rich @${sr}`, s.hz, sr, [1, 0.8, 0.5, 0.3, 0.2], 0.02, 2);
    check(`string ${s.n} ${s.letter}${s.octave} loud 2nd harmonic @${sr}`, s.hz, sr, [0.5, 1.0, 0.4], 0.02, 3);
  }
  // A string 20 cents flat and 20 cents sharp must still read as that string.
  const a = P.STRINGS[1].hz;
  check(`A2 20 cents flat @${sr}`, a * Math.pow(2, -20 / 1200), sr, [1, 0.6, 0.3], 0.01, 2);
  check(`A2 20 cents sharp @${sr}`, a * Math.pow(2, 20 / 1200), sr, [1, 0.6, 0.3], 0.01, 2);
}

// Silence must be null.
assert.strictEqual(P.detectPitch(new Float32Array(4096), 48000), null, 'silence');
// Noise alone must be null.
const noise = tone(0, 48000, 4096, [0], 0.3);
assert.strictEqual(P.detectPitch(noise, 48000), null, 'white noise');
// Frequencies of the open strings (A4 = 440).
const expect = { 6: 82.41, 5: 110.00, 4: 146.83, 3: 196.00, 2: 246.94, 1: 329.63 };
for (const s of P.STRINGS) assert.ok(Math.abs(s.hz - expect[s.n]) < 0.01, `string ${s.n} hz`);
console.log('ok   silence, noise, open-string table');

if (failures) { console.log(failures + ' failing'); process.exit(1); }
console.log('all passed');
