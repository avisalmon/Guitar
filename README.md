# Guitar

A site for teaching guitar, in Hebrew, built for the phone: holding, tuning,
chords, notes. The site listens through the microphone and gives feedback.

Served by GitHub Pages: https://avisalmon.github.io/Guitar/

## How it deploys

Plain HTML, CSS and JavaScript with no build step. Every push to `main` is
published by GitHub Pages within a minute or two.

## Layout

- `index.html` - the site (three stages in one page)
- `css/site.css`, `js/app.js` - the screens
- `js/pitch.js` - pitch detection (McLeod pitch method) and note math, pure code
- `js/chords.js` - chord listening (FFT, chroma, verdict) and the chord shapes, pure code
- `js/media.js`, `assets/photos/` - sourced photos and step-specific demonstrations
- `docs/media.md` - photo licences and video sources/chapters
- `tests/test_media_browser.py` - browser test for all holding/chord photos and targeted video embeds
- `tests/test_pitch.js` - detector test on synthetic tones (`node tests/test_pitch.js`)
- `tests/test_chords.js` - chord verdicts on synthetic strums (`node tests/test_chords.js`)
- `tests/test_chords_browser.py` - chords screen end to end with a fake microphone
- `tests/test_videos_browser.py` - help videos: cards, ids still exist, tap loads the embed
- `tests/test_hold_browser.py` - holding stage: steps, remembered self-check
- `tests/test_tuner_browser.py` - end-to-end tuner test in headless Chromium with a
  fake microphone (`.\env\Scripts\python.exe tests\test_tuner_browser.py`)
- `docs/spec.md` - what the site is and the decisions behind it (the living spec)
- `docs/backlog.md` - what is next and what is done
- `docs/methodology.md` - how the site is built: the standing rules every change follows

## Setup for the tests

    python -m venv env
    .\env\Scripts\pip.exe install -r requirements.txt
