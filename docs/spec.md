# Guitar - spec

## What it is

A site for teaching guitar to Sharon, in Hebrew, built for the phone first.
Served as a static page on GitHub Pages: https://avisalmon.github.io/Guitar/

## The stages (the menu)

1. אחיזה: how to hold the guitar and the fretting hand.
2. כיוון: tune the guitar. The site listens through the microphone and says
   whether the string is low or high, and by how much.
3. תווים בסיסיים: play a note, the site checks whether it is the right one and
   how accurate the pitch is.

The site listens and gives feedback in stages 2 and 3. That feedback is
deterministic code in the browser, never a language model.

## How the listening works

- Microphone through getUserMedia, an AnalyserNode with 4096 samples per frame,
  echo cancellation, noise suppression and auto gain switched off so the
  detector sees the raw string.
- Pitch: McLeod pitch method (normalized square difference, first key maximum
  above 90% of the best one, parabolic interpolation). Source: P. McLeod and
  G. Wyvill, "A Smarter Way to Find Pitch", ICMC 2005. Chosen because it does
  not make octave errors on a guitar, whose second harmonic is often louder
  than the fundamental. Verified in tests/test_pitch.js.
- Note math: equal temperament with A4 = 440 Hz, f = 440 * 2^(n/12), n in
  semitones from A4. Open strings E2 A2 D3 G3 B3 E4 are MIDI 40 45 50 55 59 64,
  which gives 82.41, 110.00, 146.83, 196.00, 246.94, 329.63 Hz.
- In tune: within 5 cents. Almost: within 15. The phone vibrates once when a
  string has been in tune for most of a second.
- Readings are the median of the last 6 valid frames; silence for 0.7 s clears
  the display.
- Phone notes: the AudioContext is created inside the tap on "התחל להאזין"
  because iOS only starts audio from a user gesture; the microphone needs
  HTTPS, which GitHub Pages provides; a screen wake lock is requested while
  listening when the browser supports it.

## Decisions

- 2026-12-29: start static, not full stack. Everything runs in the browser,
  no server, no API key in the page. If Sharon's progress needs to follow her
  across devices, or a coach is wanted, the content moves into babook as an
  app and course.
- 2026-12-29: Avi defined the stages and the listening feedback; the tuner is
  the first capability, the rest follows step by step.

## Open questions

- Acoustic, classical or electric first (affects the holding stage).
- What "basic notes" means for stage 3: open strings only, or first frets.
