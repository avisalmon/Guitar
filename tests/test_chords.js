// node tests/test_chords.js
// Synthetic strummed chords: each sounding string is a plucked tone with harmonics.
const P = require('../js/pitch.js');
const C = require('../js/chords.js');

const SR = 48000, N = 16384;
const HARM = [1, 0.6, 0.4, 0.25, 0.15, 0.1];

function strum(frets, detuneCents) {
  const buf = new Float32Array(N);
  frets.forEach((f, i) => {
    if (f < 0) return;
    const hz = P.hzFromMidi(P.STRINGS[i].midi + f) * Math.pow(2, (detuneCents || 0) / 1200);
    const phase = Math.random() * 6.28;
    for (let s = 0; s < N; s++) {
      const t = s / SR;
      let v = 0;
      HARM.forEach((a, k) => { v += a * Math.sin(2 * Math.PI * hz * (k + 1) * t + phase * (k + 1)); });
      buf[s] += v * 0.08 * Math.exp(-t * 0.8);
    }
  });
  return buf;
}
const name = pc => P.noteName(pc + 60).letter;
let failures = 0;
function expect(label, cond, detail) {
  if (!cond) failures++;
  console.log((cond ? 'ok  ' : 'FAIL') + ' ' + label + (detail ? ': ' + detail : ''));
}
function fmt(j) {
  return `share ${j.share.toFixed(2)} missing [${j.missing.map(name)}] extra [${j.extra.map(name)}]` +
    (j.soundsLike ? ' soundsLike ' + j.soundsLike.id : '');
}

// Every chord played as written must be judged good.
C.CHORDS.forEach(ch => {
  const j = C.judge(C.analyze(strum(ch.frets), SR), ch);
  expect(`${ch.id} played right`, j.good, fmt(j));
});
// Slightly out of tune (whole guitar 15 cents flat) still passes.
{
  const ch = C.CHORDS[0];
  const j = C.judge(C.analyze(strum(ch.frets, -15), SR), ch);
  expect('Em 15 cents flat still good', j.good, fmt(j));
}
// Em with the G string fretted at 1 is E major: not good, G# does not belong, sounds like E.
{
  const em = C.CHORDS.find(c => c.id === 'Em');
  const j = C.judge(C.analyze(strum([0, 2, 2, 1, 0, 0]), SR), em);
  expect('Em played as E: not good', !j.good, fmt(j));
  expect('Em played as E: G# is extra', j.extra.includes(8), fmt(j));
  expect('Em played as E: sounds like E', j.soundsLike && j.soundsLike.id === 'E', fmt(j));
}
// C with the G string muted: G is missing.
{
  const c = C.CHORDS.find(x => x.id === 'C');
  const j = C.judge(C.analyze(strum([-1, 3, 2, -1, 1, 0]), SR), c);
  expect('C without string 3: G missing', !j.good && j.missing.includes(7), fmt(j));
  expect('C: G lives on string 3', JSON.stringify(C.stringsForPc(c, 7)) === '[3]');
}
// D with the low E string accidentally played: E does not belong.
{
  const d = C.CHORDS.find(x => x.id === 'D');
  const j = C.judge(C.analyze(strum([0, -1, 0, 2, 3, 2]), SR), d);
  expect('D with low E: not good, E extra', !j.good && j.extra.includes(4), fmt(j));
}
// Am vs A: wrong finger on the B string.
{
  const am = C.CHORDS.find(x => x.id === 'Am');
  const j = C.judge(C.analyze(strum([-1, 0, 2, 2, 2, 0]), SR), am);
  expect('Am played as A: sounds like A', !j.good && j.soundsLike && j.soundsLike.id === 'A', fmt(j));
}
// Silence.
expect('silence is null', C.analyze(new Float32Array(N), SR) === null);

// Speed: one frame well under a video frame.
{
  const buf = strum(C.CHORDS[0].frets);
  const t0 = Date.now();
  for (let i = 0; i < 20; i++) C.analyze(buf, SR);
  const ms = (Date.now() - t0) / 20;
  expect('analyze under 15 ms per frame', ms < 15, ms.toFixed(1) + ' ms');
}
if (failures) { console.log(failures + ' failing'); process.exit(1); }
console.log('all passed');
