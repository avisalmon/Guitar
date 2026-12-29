"""End-to-end test of the chords screen: a synthetic strummed chord as the microphone.

Run:  .\\env\\Scripts\\python.exe tests\\test_chords_browser.py
"""
import http.server
import math
import random
import struct
import sys
import threading
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tests" / "out"
OUT.mkdir(exist_ok=True)
SR = 48000
OPEN_MIDI = [40, 45, 50, 55, 59, 64]  # strings 6..1
HARM = [1, 0.6, 0.4, 0.25, 0.15, 0.1]


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def write_strum(path, frets, seconds=8.0):
    """Repeated strums: every two seconds all sounding strings are plucked together."""
    n = int(SR * seconds)
    sig = [0.0] * n
    for i, f in enumerate(frets):
        if f < 0:
            continue
        f0 = hz(OPEN_MIDI[i] + f)
        phase = random.random() * 6.28
        for s in range(n):
            t = s / SR
            tt = t % 2.0
            v = 0.0
            for k, a in enumerate(HARM):
                v += a * math.sin(2 * math.pi * f0 * (k + 1) * t + phase * (k + 1))
            sig[s] += v * 0.08 * math.exp(-tt * 0.8)
    frames = b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32767)) for v in sig)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(frames)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def run_case(pw, url, wav, chord_id, expect_words, shot):
    browser = pw.chromium.launch(args=[
        "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
        f"--use-file-for-fake-audio-capture={wav}", "--autoplay-policy=no-user-gesture-required",
    ])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True, permissions=["microphone"])
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(url + "#chords")
    page.click(f'#chordGrid button[data-id="{chord_id}"]')
    page.click("#chordListenBtn")
    page.wait_for_timeout(3500)
    feedback = page.text_content("#chordFeedback").strip()
    page.screenshot(path=str(OUT / shot), full_page=True)
    done_class = page.get_attribute(f'#chordGrid button[data-id="{chord_id}"]', "class") or ""
    browser.close()
    problems = []
    if not any(w in feedback for w in expect_words):
        problems.append(f"feedback {feedback!r} lacks {expect_words}")
    if errors:
        problems.append("browser errors: " + "; ".join(errors))
    print(f"{'ok  ' if not problems else 'FAIL'} {shot}: {feedback}" + (" | " + "; ".join(problems) if problems else ""))
    return (not problems), ("done" in done_class)


def main():
    random.seed(1)
    em = OUT / "em.wav"
    e_as_em = OUT / "e_for_em.wav"
    write_strum(em, [0, 2, 2, 0, 0, 0])
    write_strum(e_as_em, [0, 2, 2, 1, 0, 0])
    handler = lambda *a, **k: Quiet(*a, directory=str(ROOT), **k)  # noqa: E731
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/index.html"
    ok = True
    with sync_playwright() as pw:
        good, marked = run_case(pw, url, em, "Em", ["מעולה", "נכון"], "chords_em_good.png")
        ok &= good
        if not marked:
            print("FAIL Em not marked done after a clean strum"); ok = False
        good, _ = run_case(pw, url, e_as_em, "Em", ["נשמע כמו E", "שלא שייך"], "chords_em_wrong.png")
        ok &= good
        # Desktop look of the chord list + a diagram, no microphone.
        browser = pw.chromium.launch()
        page = browser.new_context(viewport={"width": 1280, "height": 900}).new_page()
        page.goto(url + "#chords")
        page.click('#chordGrid button[data-id="C"]')
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "chords_desktop.png"))
        browser.close()
    srv.shutdown()
    print("all passed" if ok else "FAILED")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
