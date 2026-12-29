"""Real local photos and targeted YouTube embeds, without fetching external media.

Run: python tests/test_media_browser.py
Set CHROMIUM_PATH for an installed system Chromium if necessary.
"""
import http.server
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tests" / "out"
OUT.mkdir(exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), lambda *a, **k: Quiet(*a, directory=str(ROOT), **k))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/index.html"
    expected = {
        "chair": ("Rpalo0sbpj4", 639), "stool": ("XZytx1TwEag", 43),
        "contact": ("Rpalo0sbpj4", 252), "angle": ("XZytx1TwEag", 86),
        "back": ("Rpalo0sbpj4", 41), "right": ("Rpalo0sbpj4", 429),
        "left": ("HTjwvwCZmRo", 0),
    }
    chord_expected = {
        "Em": ("2uPw4Ki1mJI", 0), "Am": ("9Vxt29nswT4", 0),
        "E": ("KqV8S8UCwLs", 0), "A": ("R_qmvyUDvEc", 126),
        "D": ("l1-qGzEqi_E", 0), "C": ("tL0oIXV0KMI", 0),
        "G": ("R_qmvyUDvEc", 320),
    }
    with sync_playwright() as pw:
        opts = {"executable_path": os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}
        browser = pw.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"], **opts)
        for width, height in [(390, 844), (1280, 900)]:
            context = browser.new_context(viewport={"width": width, "height": height}, permissions=["microphone"])
            # YouTube is intentionally not used as a network dependency in this
            # browser test. The distinct external availability test covers IDs.
            context.route("https://**", lambda r: r.fulfill(status=200, body=""))
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url + "#hold")
            page.locator(".lesson-photo img").evaluate_all("imgs => imgs.forEach(i => i.loading = 'eager')")
            page.wait_for_function("Array.from(document.querySelectorAll('#holdSteps .lesson-photo img')).every(i => i.complete && i.naturalWidth > 0)")
            assert page.locator("iframe").count() == 0
            for key, (video, seconds) in expected.items():
                step = page.locator(f'[data-step="{key}"]')
                assert step.locator(".lesson-photo img").count() >= 1
                assert step.locator(".photo-credit a").count() >= 2
                check_video(page, step, video, seconds)
                step.scroll_into_view_if_needed()
                step.screenshot(path=str(OUT / f"hold_{key}_{width}.png"))
            # Opening a second step closes the first one. A stage change closes it too.
            chair = page.locator('[data-step="chair"]')
            stool = page.locator('[data-step="stool"]')
            chair.locator(".lesson-video-toggle").click()
            stool.locator(".lesson-video-toggle").click()
            assert chair.locator("iframe").count() == 0 and stool.locator("iframe").count() == 1
            stool.locator(".lesson-video-toggle").click()
            chair.scroll_into_view_if_needed()
            page.screenshot(path=str(OUT / f"media_hold_{width}.png"))
            page.locator('[data-step="right"]').scroll_into_view_if_needed()
            page.screenshot(path=str(OUT / f"media_hand_{width}.png"))
            page.locator('nav a[data-tab="chords"]').click()
            assert page.locator(".lesson-video iframe").count() == 0
            for chord, (video, seconds) in chord_expected.items():
                page.locator(f'#chordGrid button[data-id="{chord}"]').click()
                img = page.locator("#chordMedia img")
                img.wait_for()
                page.wait_for_function("document.querySelector('#chordMedia img').complete && document.querySelector('#chordMedia img').naturalWidth > 0")
                assert img.get_attribute("src").endswith(f"chord-{chord.lower()}.jpg")
                assert page.locator("#chordDiagram svg").count() == 1
                assert page.locator("#chordHow").text_content()
                check_video(page, page.locator("#chordVideo"), video, seconds)
                assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
                page.locator("#chordPractice").screenshot(path=str(OUT / f"chord_{chord}_{width}.png"))
            page.locator('#chordGrid button[data-id="Am"]').click()
            page.wait_for_timeout(500)
            page.screenshot(path=str(OUT / f"media_chord_{width}.png"))
            # A video and the microphone should never be active at the same time.
            page.locator("#chordListenBtn").click()
            page.wait_for_function("document.querySelector('#chordListenBtn').classList.contains('stop')")
            page.locator("#chordVideo .lesson-video-toggle").click()
            assert not page.locator("#chordListenBtn").evaluate("e => e.classList.contains('stop')")
            assert page.locator("#chordVideo iframe").count() == 1
            page.locator("#chordListenBtn").click()
            assert page.locator("#chordVideo iframe").count() == 0
            page.wait_for_function("document.querySelector('#chordListenBtn').classList.contains('stop')")
            page.locator("#chordListenBtn").click()
            assert not errors, errors
            context.close()
        browser.close()
    server.shutdown()
    print("ok   all 7 hold steps and 7 chords, local photos, credits, tap-to-load videos, chapters and responsive layouts")


def check_video(page, scope, video, seconds):
    btn = scope.locator(".lesson-video-toggle")
    btn.click()
    frame = scope.locator(".lesson-video iframe")
    assert frame.count() == 1
    src = frame.get_attribute("src")
    assert f"youtube-nocookie.com/embed/{video}?" in src, src
    if seconds:
        assert f"&start={seconds}" in src, src
    assert btn.get_attribute("aria-expanded") == "true"
    assert page.locator(".lesson-video iframe").count() == 1
    btn.click()
    assert scope.locator("iframe").count() == 0
    assert btn.get_attribute("aria-expanded") == "false"


if __name__ == "__main__":
    main()
