"""Help videos: every stage has its cards, thumbnails resolve, a tap loads the YouTube frame.

Run:  .\\env\\Scripts\\python.exe tests\\test_videos_browser.py
"""
import http.server
import sys
import threading
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def head_ok(url):
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status == 200
    except Exception:
        return False


def main():
    handler = lambda *a, **k: Quiet(*a, directory=str(ROOT), **k)  # noqa: E731
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/index.html"
    problems = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True).new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url + "#hold")
        counts = {}
        ids = []
        for stage in ("hold", "tune", "chords"):
            box = page.locator(f'.videos[data-stage="{stage}"]')
            n = box.locator(".video").count()
            counts[stage] = n
            if n < 2:
                problems.append(f"{stage}: only {n} videos")
            ids += box.locator(".video").evaluate_all("els => els.map(e => e.dataset.id)")
        # Include all targeted demonstrations, even those rendered only after
        # choosing a chord. Dedupe IDs shared by multiple timed chapters.
        ids += page.locator('#holdSteps .lesson-video').evaluate_all("els => els.map(e => e.dataset.id)")
        page.locator('nav a[data-tab="chords"]').click()
        for chord in ("Em", "Am", "E", "A", "D", "C", "G"):
            page.locator(f'#chordGrid button[data-id="{chord}"]').click()
            ids.append(page.locator('#chordVideo .lesson-video').get_attribute('data-id'))
        ids = list(dict.fromkeys(ids))
        page.locator('nav a[data-tab="hold"]').click()
        # Thumbnails: YouTube answers 200 for a real video id (404 for a wrong one).
        for vid in ids:
            if not head_ok(f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"):
                problems.append(f"no thumbnail for {vid}")
            if not head_ok(f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"):
                problems.append(f"oEmbed says no such video: {vid}")
        # A tap turns the poster into the embed frame.
        first = page.locator('.videos[data-stage="hold"] .video').first
        vid = first.get_attribute("data-id")
        first.locator(".video-poster").click()
        frame = first.locator("iframe.video-frame")
        if frame.count() != 1 or vid not in (frame.get_attribute("src") or ""):
            problems.append("tap did not load the embed frame")
        if errors:
            problems.append("browser errors: " + "; ".join(errors))
        browser.close()
    srv.shutdown()
    print(("ok   " if not problems else "FAIL ") + f"videos {counts}; " + ("; ".join(problems) or "all passed"))
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
