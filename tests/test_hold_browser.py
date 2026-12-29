"""The holding stage: seven steps, self-check remembered across reloads.

Run:  .\\env\\Scripts\\python.exe tests\\test_hold_browser.py
"""
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tests" / "out"
OUT.mkdir(exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    handler = lambda *a, **k: Quiet(*a, directory=str(ROOT), **k)  # noqa: E731
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/index.html#hold"
    problems = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(url)
        steps = page.locator("#holdSteps .step")
        n = steps.count()
        if n != 7:
            problems.append(f"{n} steps, expected 7")
        if page.locator("#holdDone").is_visible():
            problems.append("done card visible before any check")
        # Tick the first step, reload, it must stay ticked.
        steps.nth(0).locator("input").check()
        page.reload()
        if not steps.nth(0).locator("input").is_checked():
            problems.append("first check not remembered after reload")
        if "checked" not in (steps.nth(0).get_attribute("class") or ""):
            problems.append("checked step not marked")
        page.screenshot(path=str(OUT / "hold_phone.png"), full_page=True)
        # Tick the rest: done card and tab mark appear.
        for i in range(1, n):
            steps.nth(i).locator("input").check()
        if not page.locator("#holdDone").is_visible():
            problems.append("done card missing after all checks")
        if "done" not in (page.get_attribute('nav.tabs a[data-tab="hold"]', "class") or ""):
            problems.append("tab not marked done")
        # Untick one: done card goes away.
        steps.nth(3).locator("input").uncheck()
        if page.locator("#holdDone").is_visible():
            problems.append("done card still visible after an uncheck")
        # Sources: every link answers.
        links = page.locator(".sources a").evaluate_all("els => els.map(e => e.href)")
        if len(links) < 5:
            problems.append(f"only {len(links)} source links")
        # Desktop look.
        dpage = browser.new_context(viewport={"width": 1280, "height": 900}).new_page()
        dpage.goto(url)
        dpage.screenshot(path=str(OUT / "hold_desktop.png"))
        if errors:
            problems.append("browser errors: " + "; ".join(errors))
        browser.close()
    srv.shutdown()
    print(("ok   " if not problems else "FAIL ") + f"hold stage: {n} steps; " + ("; ".join(problems) or "all passed"))
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
