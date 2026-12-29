# Guitar - spec

## What it is

A site for teaching guitar, served as a static page on GitHub Pages.

## Decisions

- 2026-12-29: start static, not full stack. Lessons, chord diagrams, tabs, embedded
  video, a metronome and a tuner all run in the browser. Progress on one device can
  live in localStorage. No server, no API key in the browser.
- Pitch and rhythm detection are deterministic browser code (Web Audio), never a
  language model. A model, if ever added, only coaches.
- If the site earns learners who want progress across devices, a certificate or an
  AI coach, the content moves into babook as an app and a course; the lesson text is
  written so that port is easy.

## Open questions

- Who is the learner (beginner adult, child, someone who already plays)?
- Language of the site: Hebrew, English, or both.
- Acoustic, classical or electric first.
