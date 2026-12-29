"""End-to-end test of the tuner screen in headless Chromium.

Chromium's fake audio capture plays a WAV file as the microphone, so
getUserMedia, the analyser and the detector all run for real.

Run:  .\\env\\Scripts\\python.exe tests\\test_tuner_browser.py
"""
import http.server
import math
import os
import struct
import sys
import threading
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")  # Hebrew in the Windows console

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tests" / "out"
OUT.mkdir(exist_ok=True)
SR = 48000
A2 = 110.0
CENTS_FLAT = -25


def write_wav(path, hz, seconds=6.0):
    """Guitar-like tone: fundamental plus decaying harmonics."""
    n = int(SR * seconds)
    frames = bytearray()
    for i in range(n):
        t = i / SR
        v = (math.sin(2 * math.pi * hz * t)
             + 0.7 * math.sin(2 * math.pi * 2 * hz * t)
             + 0.4 * math.sin(2 * math.pi * 3 * hz * t))
        frames += struct.pack("<h", int(0.25 * v / 2.1 * 32767))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(frames))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = lambda *a, **k: Quiet(*a, directory=str(ROOT), **k)  # noqa: E731
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def run_case(pw, url, wav, expect_letter, expect_words, shot):
    browser = pw.chromium.launch(args=[
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        f"--use-file-for-fake-audio-capture={wav}",
        "--autoplay-policy=no-user-gesture-required",
    ])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True, permissions=["microphone"])
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(url + "#tune")
    page.click("#listenBtn")
    page.wait_for_function(
        "() => document.getElementById('noteLetter').textContent.trim().length > 0", timeout=8000)
    page.wait_for_timeout(1500)  # let the median settle and the "held" state arrive
    letter = page.text_content("#noteLetter").strip()
    feedback = page.text_content("#feedback").strip()
    hz = page.text_content("#hz").strip()
    page.screenshot(path=str(OUT / shot), full_page=True)
    browser.close()
    problems = []
    if not letter.startswith(expect_letter):
        problems.append(f"letter {letter!r} != {expect_letter}")
    if not any(w in feedback for w in expect_words):
        problems.append(f"feedback {feedback!r} lacks {expect_words}")
    if errors:
        problems.append("browser errors: " + "; ".join(errors))
    print(f"{'ok  ' if not problems else 'FAIL'} {shot}: {letter} | {feedback} | {hz}" +
          (" | " + "; ".join(problems) if problems else ""))
    return not problems


def main():
    in_tune = OUT / "a2.wav"
    flat = OUT / "a2_flat.wav"
    write_wav(in_tune, A2)
    write_wav(flat, A2 * 2 ** (CENTS_FLAT / 1200))
    srv = serve()
    url = f"http://127.0.0.1:{srv.server_port}/index.html"
    ok = True
    with sync_playwright() as pw:
        ok &= run_case(pw, url, in_tune, "A", ["מכוון"], "tuner_in_tune.png")
        ok &= run_case(pw, url, flat, "A", ["נמוך", "למתוח"], "tuner_flat.png")
        # Desktop view of the same screen, for the look.
        browser = pw.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
                                           f"--use-file-for-fake-audio-capture={in_tune}"])
        page = browser.new_context(viewport={"width": 1280, "height": 900}, permissions=["microphone"]).new_page()
        page.goto(url + "#tune")
        page.click("#listenBtn")
        page.wait_for_timeout(2500)
        page.screenshot(path=str(OUT / "tuner_desktop.png"))
        browser.close()
    srv.shutdown()
    print("all passed" if ok else "FAILED")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
