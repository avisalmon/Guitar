# Guitar - spec

## What it is

"הגיטרה של שרון": a site for teaching classical guitar to Sharon (he), in
Hebrew, built for the phone first.
Served as a static page on GitHub Pages: https://avisalmon.github.io/Guitar/

## The stages (the menu)

1. אחיזה: how to hold the guitar and the fretting hand.
2. כיוון: tune the guitar. The site listens through the microphone and says
   whether the string is low or high, and by how much.
3. אקורדים: learn the basic chords; play one and the site listens and says
   whether it sounds right (Avi, 2026-12-29: this comes right after holding).
4. תווים: play a note, the site checks whether it is the right one and how
   accurate the pitch is.

The site listens and gives feedback in stages 2, 3 and 4. That feedback is
deterministic code in the browser, never a language model.

## Stage 1, אחיזה (built 2026-12-29)

Classical guitar, right-handed wording with a note for left-handed players.
Seven numbered steps, each with a "בדקתי" checkbox kept in localStorage
(key guitar.hold.checks); all seven ticked shows a "done" card and a check
mark on the tab. A common-mistakes card and a sources card close the stage.
No photos yet; see backlog.

Every instruction on the page traces to one of these sources (read 2026-12-29):
- Bradford Werner, "How do I position the classical guitar?",
  https://www.thisisclassicalguitar.com/how-to-position-classical-guitar/
  and his posture lesson: sit toward the edge of the chair, shoulders level,
  left foot on the footstool with the right foot on the ground, knee at about
  90 degrees as the healthy answer, headstock around eye level, neck at about
  45 degrees, the four contact points (chest, right forearm, right thigh, left
  thigh), face of the guitar straight up and not tilted toward you, do not lean
  the guitar back to see the frets, no forcing through pain.
- Classical Guitar Academy, "Classical Guitar Posture",
  https://www.classicalguitaracademy.co.uk/classical-guitar-posture/ : hard
  chair or thin cushion, not sofa or bed, sit on the edge, a guitar support
  keeps both feet down and is easier on the back, right leg too far out makes
  the guitar slide and you grip the neck, too close makes the neck flat, you
  should just see strings 1 and 6, right forearm on the highest point of the
  lower bout, fingers near the sound hole.
- Classical Guitar Academy, "Left Hand Position and Technique",
  https://classicalguitaracademy.co.uk/left-hand-position-and-technique/ :
  thumb on the back of the neck behind fingers 1 and 2, side of the thumb not
  the pad, wrist as straight as possible, fingertips, press directly behind the
  fret, too far back buzzes, pressing at an angle bends the note sharp.
- Douglas Niedt, "Left-Hand Position", https://douglasniedt.com/lefthandposition.html
  and "Right-Hand Position", https://douglasniedt.com/techtiprighthandposition.html :
  thumb a passive participant, no vice grip, right wrist straight and flat, not
  arched or sunk, right thumb toward the bass strings, i on string 3, m on 2,
  a on 1.
- Simon Powis, "The Sitting Position",
  https://www.classicalguitarcorner.com/the-sitting-position/ : sit without the
  guitar first, chair without arms, shoulders level, eyes forward.
Yamaha's guide refused automated reading (HTTP 403) and is not used.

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
- 2026-12-29: classical guitar (Avi).

## Open questions

- What "basic notes" means for stage 3: open strings only, or first frets.
