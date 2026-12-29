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
mark on the tab. A common-mistakes card, the help videos and a sources card
close the stage.

Illustration: no drawn figures. SVG schematics were tried on 2026-12-29 and
dropped by Avi as poor. The step pictures will be photos (Sharon's own posture,
or a free-licensed source if one turns up) and the help videos.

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

## Stage 3, אקורדים (built 2026-12-29)

Seven open chords in teaching order: Em, Am, E, A, D, C, G. A chord button
opens the practice card: an SVG diagram drawn from the chord's fret and finger
arrays (strings 6..1 left to right, nut on top), a sentence that says which
finger goes where, and the listening button. A chord strummed cleanly for a
second is marked learned (localStorage key guitar.chords.done); all seven
marks the tab.

Shapes and fingerings (read 2026-12-29):
- Fingerings verbatim from Wikibooks, "Guitar/Open Chords",
  https://en.wikibooks.org/wiki/Guitar/Open_Chords : Em (o23ooo), Am (xo221o),
  E (o231oo), A (xo123o), D (xxo132), C (x32o1o), G alternative (21ooo3).
- Frets from Wikipedia, "Guitar chord", https://en.wikipedia.org/wiki/Guitar_chord :
  Em 022000, Am x02210, E 022100, A x02220 (page prose: sixth string not
  played), D xx0232, C x32010 (same), G 320003.
  JustinGuitar refused automated reading (HTTP 403) and is not used.

How the chord listening works (js/chords.js, pure code):
- A 16384-sample frame (0.34 s at 48 kHz), Hann window, radix-2 FFT written
  in the file so Node can run the same code.
- Spectral peaks between 70 and 1100 Hz are folded into a 12-bin chroma
  (energy share per pitch class), peaks above 400 Hz weighted down so high
  harmonics count less.
- Verdict against the chosen chord: at least 85% of the energy on chord tones
  and every chord tone heard. "Heard" means a fundamental of one of the strings
  that should sound it is a peak within 45 cents carrying at least 1% of the
  energy. This is checked on the fundamentals, not the chroma, because the
  third harmonic of C lands on G and would hide a missing G string.
- A non-chord pitch class with more than 10% of the energy "does not belong".
  If another chord of the seven is a clean match, the feedback says "this
  sounds like X". Majority of 3 out of the last 5 frames, held for a second.
- The chroma bars under the feedback show what the microphone hears, chord
  tones in the accent colour, so a real-guitar session can be read.
- Thresholds come from synthetic strums; Avi's test with the real guitar
  decides them.

## Help videos (added 2026-12-29)

Avi asked for YouTube tutorials as support material. Each stage ends with a
"סרטוני עזר" card. A video shows as its YouTube thumbnail with a play button
and loads the youtube-nocookie embed only when tapped, so the page costs no
phone data until the learner wants a video. Each card gives, in Hebrew, what
the video shows, then the video's own title and channel as credit and a link
to it on YouTube. Embedding through YouTube's player is what YouTube permits,
so no licence question arises. If a channel disables embedding, the frame
shows YouTube's own "watch on YouTube" link.

Chosen (verified by YouTube's oEmbed endpoint on 2026-12-29):
- אחיזה: dYC9awwT_YQ "Classical Guitar Position Lesson" (This is Classical
  Guitar, the same teacher as the written source), gOxJd7xvvdk "Classical
  Guitar Posture, Seating, & Footstool Technique" (NBN Guitar). No Hebrew
  classical posture video was found.
- כיוון: NaHtxmsC_gs (offbeat music, Hebrew, classical and electric with an
  app), 8FOPQrQSJN0 (יונתן גלפנד, Hebrew tip).
- אקורדים: R_qmvyUDvEc "First 7 Chords To Learn on Guitar" (Andy Guitar,
  Avi's pick, the same seven chords), veFOlfda3e4 (פיני אלקיים, Hebrew, first
  chord), XM29-XYc5dk (Uri Baranes, Hebrew, remembering chords).
The list lives in VIDEOS in js/app.js; tests/test_videos_browser.py checks
each id still answers.

## How the listening works

- One shared microphone object in app.js; leaving a screen stops it. The
  tuner uses an AnalyserNode with 4096 samples per frame, the chords 16384;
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

- 2026-12-29: the methodology is written down in docs/methodology.md and
  every new rule goes there (Avi).

- 2026-12-29: start static, not full stack. Everything runs in the browser,
  no server, no API key in the page. If Sharon's progress needs to follow her
  across devices, or a coach is wanted, the content moves into babook as an
  app and course.
- 2026-12-29: Avi defined the stages and the listening feedback; the tuner is
  the first capability, the rest follows step by step.
- 2026-12-29: classical guitar (Avi).

## Open questions

- What "basic notes" means for stage 3: open strings only, or first frets.

## Step-by-step photographs and demonstrations (2026-12-29)

Each of the seven holding steps now has a real, openly licensed photograph,
a short Hebrew caption and a targeted YouTube demonstration. The photo is
local, tappable to open the full view, with a link to its source and licence.
The chair, guitar angle, contact and shoulder views reuse the verified
classical posture photograph with different display crops (not a generated
or altered hand); the stool and both hands have dedicated close-ups.
The left hand includes two views.

Each of the seven chord practice cards now starts with a real photograph of
the fretting fingers, followed by the relevant video, exact numbered chord diagram and
instructions. The photographs for E and G are on another guitar type, labelled
as such; the frets and string positions are the same. The photos demonstrate
finger placement, not ideal thumb position. Follow the classical left-hand
posture lesson for the thumb and wrist. The diagram is the authoritative
fingering if an instructor shows a variation.

Media metadata lives in js/media.js; photos are in assets/photos. All photos
are displayed with source, attribution and licence. The list of sources and
the video chapters checked on 2026-12-29 is in docs/media.md.

A compact demonstration button appears in each holding step and each selected
chord. It opens the YouTube privacy-enhanced iframe only when tapped, starting
at the relevant chapter where one exists; it has a direct YouTube fallback.
Closing the button, changing stage or chord, starting listening, and opening
another video close the current demonstration. Opening a video stops the
microphone, to avoid recognising the teacher's audio instead of the learner's.
Previous general help-video cards remain available.
