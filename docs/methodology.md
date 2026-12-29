# How this site is built (the methodology)

The standing rules for "הגיטרה של שרון". Every change follows them, and a new
rule is added here the moment it is decided. The spec (`spec.md`) says what
the site is; this file says how it gets built.

## 1. What the site is allowed to be

- A static site on GitHub Pages: HTML, CSS and plain JavaScript, no build step,
  no server, no framework. A push to `main` publishes within a minute or two.
- No API key ever appears in the page. Anything that would need one (a model,
  a paid service) is not done here. If it is ever wanted, the site moves into
  babook as an app, where keys live on a server.
- The learner's progress is kept on the device in localStorage, one key per
  stage (`guitar.hold.checks`, `guitar.chords.done`). Nothing is sent anywhere.

## 2. Phone first, Hebrew, one person

- The learner is Sharon. The site is written for the phone he holds while the
  guitar is on his lap: large tap targets (48 px or more), one column, sticky
  stage menu, the microphone started inside the tap so iOS allows it, a screen
  wake lock while listening.
- Hebrew, right to left (`<html lang="he" dir="rtl">`). Numbers and Latin
  note names get `dir="ltr"` spans so they do not reverse. Wording is plain,
  short, and mostly infinitive ("לפרוט", "לבדוק") so it reads naturally for
  him; the system speaks in the feminine (המערכת מאזינה).
- No em dashes, no emojis, no marketing prose.

## 3. Facts come from sources, never from memory

- Every instruction on the site traces to a named source that was actually
  read, and the page carries a "מקורות" card linking them. The spec records
  which claim came from which page and when it was read.
- Sources that refuse automated reading (HTTP 403) are not used and are noted
  as such; nothing is reconstructed from memory in their place.
- Music arithmetic is computed, not recalled: equal temperament, A4 = 440 Hz,
  f = 440 * 2^(n/12).
- Media on a public site must be free to show: Wikimedia Commons (CC or public
  domain) with credit, YouTube only through YouTube's own embed. Nothing
  copied from a site that did not license it.
- Real instructional photographs are stored locally, credited per image with
  the original source and licence. Views may crop a photo, but never invent
  hand positions. A video demonstration should start at its relevant published
  chapter and only load when tapped. The microphone stops during video playback.
- No hand-drawn SVG illustrations of people or hands: tried 2026-12-29, the
  drawings were poor, and Avi dropped them. Illustration comes from photos
  (free-licensed or taken at home) and embedded videos.

## 4. Listening is deterministic

- Pitch and chord recognition are code in the browser (`js/pitch.js`,
  `js/chords.js`): a McLeod pitch detector for one string, an FFT folded into a
  chroma with fundamentals checked for a chord. A language model is never the
  judge of whether something was played right.
- Thresholds (cents in tune, energy share, "heard" peak share) are written as
  named constants at the top of the file with the reason beside them, start
  from synthetic tests, and are adjusted only from what the real guitar shows.
- Feedback names the thing to fix (which string, which note, which chord it
  sounds like), not just pass or fail.

## 5. Pure code and tests at two levels

- Anything that can be pure is pure: the detectors take a Float32Array and a
  sample rate, know nothing about the DOM or Web Audio, and export to both the
  browser and Node.
- Node tests run the pure code on synthetic signals (`tests/test_pitch.js`,
  `tests/test_chords.js`): every open string, loud harmonics, out of tune,
  wrong chords, silence, speed.
- Browser tests run the real page in headless Chromium through Playwright
  (`tests/test_*_browser.py`), with Chromium's fake microphone playing a WAV
  file as the input, so getUserMedia, the analyser and the screens are
  exercised end to end. They also check persistence across reload and that
  every external id (a YouTube video) still answers.
- All tests pass before a push. A new screen gets a browser test with it.
- Screenshots at phone (390 px) and desktop widths are taken and looked at
  before a push; what the screenshot shows wrong is fixed first.

## 6. Documents and the rhythm of work

- `docs/spec.md` is the living spec: what each stage is, the decisions with
  their dates, the sources, the open questions. It changes in the same commit
  as the code it describes.
- `docs/backlog.md` says what is next and what is done, with dates.
- Avi defines a stage in a sentence or two; the stage is built whole (content,
  listening, tests, docs), pushed, and the live link sent to him with what was
  tested and what was not. He tests with the real guitar; thresholds and
  wording follow his findings.
- One stage per push, pushed as soon as it works. No waiting to batch.
- Commits say what changed and why in plain words.

## 7. Layout

- `index.html` the whole site, one panel per stage
- `css/site.css` the styles
- `js/app.js` tabs, the shared microphone, the screens
- `js/pitch.js`, `js/chords.js` pure listening code
- `tests/` Node and Playwright tests; `tests/out/` is ignored scratch
- `docs/` spec, backlog, this file
- `env/` the Python virtualenv for the browser tests (ignored),
  `requirements.txt` pins Playwright
