"""Check all workspaces under a static project subpath with Chromium."""

import csv
import json
import os
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
screens = os.environ.get("LAB_SCREENS")
sizes = [(360, 800), (768, 1024), (1366, 768), (1920, 1080), (2560, 1440)]
routes = ["journey", "sources", "sites", "sky", "shower", "population", "fit", "field", "learn"]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def checks(browser, base):
    errors = []
    p = browser.new_page(accept_downloads=True)
    p.set_default_timeout(12000)
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

    def click(k):
        p.locator('[data-do="' + k + '"]').click()

    def choose(key, v):
        p.locator("#f-" + key).select_option(str(v))

    def go(key):
        p.locator(f'nav a[href="#{key}"]').click()
        p.wait_for_function(
            "key=>document.querySelector('nav [aria-current]').hash === '#'+key",
            arg=key,
        )

    def done():
        p.wait_for_function(
            "document.querySelector('#status')?.innerText.includes('ms')"
        )

    p.goto(base, wait_until="networkidle")
    for w, h in sizes:
        p.set_viewport_size({"width": w, "height": h})
        for lang in ["en", "ru"]:
            p.select_option("#language-choice", lang)
            for theme in ["dark", "light"]:
                if p.locator("html").get_attribute("data-theme") != theme:
                    p.click("#theme-choice")
                for r in routes:
                    go(r)
                    if r == "population":
                        done()
                    assert p.locator("#plot").is_visible(), r
                    assert p.evaluate(
                        "document.documentElement.scrollWidth <= innerWidth"
                    ), (w, r, lang)
                    assert p.evaluate(
                        r"!document.body.innerText.match(/undefined|NaN|\[object Object\]/)"
                    ), (w, r, lang)
                    assert p.evaluate(
                        "Array.from(document.querySelectorAll('.transport')).every(el=>el.scrollWidth <= el.clientWidth+1)"
                    ), (w, r, lang)
                    assert not errors, errors
                    if screens and (
                        (r == "journey" and lang == "en" and theme == "dark")
                        or (
                            w == 1366
                            and lang == "ru"
                            and theme == "light"
                            and r in ["sky", "fit", "sites", "shower"]
                        )
                    ):
                        p.evaluate("window.scrollTo(0,0)")
                        p.screenshot(path=str(Path(screens) / f"{r}-{w}.png"))
        print(w, h, "passed", flush=True)
    p.set_viewport_size({"width": 1366, "height": 768})
    p.select_option("#language-choice", "en")
    go("sources")
    click("source-view-spectrum")
    assert p.get_attribute("#source-view-spectrum", "aria-pressed") == "true"
    assert "12.41%" in p.inner_text("#middle")
    assert "0.69%" in p.inner_text("#middle")
    p.locator("#f-injectionMax").fill("40")
    p.locator("#f-injectionMax").press("Tab")
    assert p.locator("#middle tbody tr").nth(1).inner_text().endswith("0%\t0%")
    p.locator("#f-injectionMin").fill("40")
    p.locator("#f-injectionMin").press("Tab")
    assert "lower energy" in p.inner_text("#middle")
    p.locator("#f-injectionMin").fill("1")
    p.locator("#f-injectionMin").press("Tab")
    click("export")
    with p.expect_download() as downloaded:
        click("csv")
    injected = list(csv.DictReader(downloaded.value.path().read_text().splitlines()))
    assert len(injected) == 121
    assert float(injected[-1]["energy_EeV"]) == 40
    assert float(injected[0]["hillas_EeV"]) > 9
    assert float(injected[0]["cutoff_fraction_above_50"]) == 0
    click("close")
    click("source-view-hillas")
    go("sources")
    assert p.locator("#extra tbody tr").count() == 7
    assert "exceeds" in p.inner_text("#middle .warn")
    p.locator("#f-hillasBeta").fill("1")
    p.locator("#f-hillasBeta").press("Tab")
    assert "within both" in p.inner_text("#middle .accent")
    choose("astroSource", "vela")
    assert p.locator('[data-do="launch-from"]').count() == 0
    click("check-coverage")
    p.wait_for_selector('nav a[href="#sky"][aria-current]')
    assert abs(float(p.input_value("#f-ra")) - 128.8359) < 1

    go("sources")
    click("astro-m87")
    assert p.input_value("#f-astroSource") == "m87"
    click("launch-from")
    p.wait_for_selector('nav a[href="#journey"][aria-current]')
    assert p.input_value("#f-distance") == "16.7"
    go("sources")
    choose("astroSource", "custom")
    p.locator("#f-customSourceRa").fill("250")
    p.locator("#f-customSourceRa").press("Tab")
    click("export")
    with p.expect_download() as downloaded:
        click("csv")
    source_row = next(csv.DictReader(downloaded.value.path().read_text().splitlines()))
    assert source_row["source"] == "custom"
    assert float(source_row["ra_j2000_deg"]) == 250
    assert float(source_row["beta"]) == 1
    click("close")
    choose("astroSource", "m82")
    go("sources")
    if screens:
        p.screenshot(path=str(Path(screens) / "sources-1366.png"), full_page=True)
    p.goto(base + "#journey", wait_until="networkidle")
    p.reload(wait_until="networkidle")
    click("mode1")
    p.locator(".help").first.click()
    click("close")
    click("play")
    p.wait_for_timeout(170)
    click("play")
    for k in ["plus", "minus", "next", "back", "reset"]:
        click(k)
    # Even fast playback and a jump straight to the ground stop at approach.
    p.select_option("#speed", "8")
    click("play")
    p.wait_for_selector("dialog[open] .fit-options")
    assert p.input_value("#steps") == "4"
    paused = p.input_value("#scrub")
    p.wait_for_timeout(220)
    assert p.input_value("#scrub") == paused
    p.keyboard.press("Escape")
    assert not p.locator("dialog").is_visible()
    p.select_option("#steps", "8")
    p.check('input[name="estimator"][value="sphere"]')
    click("confirm-fit")
    assert p.locator("[data-fit] tbody tr").count() == 1
    assert "Gauss" in p.inner_text("[data-fit]")
    click("reset")
    for i in range(10):
        p.select_option("#steps", str(i))
        if i == 5:
            click("confirm-fit")
    assert p.input_value("#steps") == "9"

    # Two distinct solutions for the same sky direction, with Auger below horizon.
    click("demo-pair")
    assert p.locator("dialog [data-receiver]").count() == 3
    assert "Below horizon" in p.inner_text("dialog [data-receiver=auger]")
    click("confirm-fit")
    click("to-results")
    assert p.locator("[data-fit]").count() == 2
    assert p.locator("[data-fit] tbody tr").count() == 8
    click("look-ta")
    assert p.input_value("#f-site") == "auger"
    assert "Telescope Array" in p.inner_text("#read")
    click("export")
    with p.expect_download() as downloaded:
        click("csv")
    rows = list(csv.DictReader(downloaded.value.path().read_text().splitlines()))
    assert sum(r["status"] == "ok" for r in rows) == 8
    assert {r["site"] for r in rows if r["status"] == "ok"} == {"yakutsk", "ta"}
    assert all(r["true_ra_deg"] == "205" for r in rows)
    click("close")
    click("choose-fit")
    p.check('input[name="estimator"][value="ls"]')
    click("confirm-fit")
    assert p.locator("[data-fit] tbody tr").count() == 2
    p.set_viewport_size({"width": 360, "height": 800})
    assert p.evaluate("Array.from(document.querySelectorAll('.receiver-fit .scroll')).every(e=>e.scrollWidth<=e.clientWidth+1)")
    p.set_viewport_size({"width": 1366, "height": 768})
    p.fill("#f-ra", "45")
    p.locator("#f-ra").press("Tab")
    p.fill("#f-dec", "-30")
    p.locator("#f-dec").press("Tab")
    click("choose-fit")
    assert "No field of view" in p.inner_text("dialog")
    assert p.locator("dialog .fit-options").count() == 0
    click("close")
    choose("site", "yakutsk")
    choose("frame", "source")
    for k in ["1", "2", "3", "4", "5", "6", "auto"]:
        p.select_option("#camera", k)
    p.select_option("#speed", "4")
    p.locator("#scrub").press("Home")
    p.select_option("#steps", "4")
    p.locator("#plot").press("ArrowRight")
    choose("nucleus", "custom")
    choose("nucleus", "carbon")
    for k in ["sky", "local", "source"]:
        choose("frame", k)
    for k in ["save", "store", "close"]:
        click(k)
    choose("nucleus", "proton")
    for k in ["save", "store", "load1"]:
        click(k)
    assert p.input_value("#f-nucleus") == "carbon"
    click("export")
    for k in ["json", "csv", "png", "svg", "html"]:
        with p.expect_download() as downloading:
            click(k)
        f = downloading.value.path()
        assert f.stat().st_size > 5
        if k == "json":
            snapshot = f.read_bytes()
            assert json.loads(snapshot)["params"]["nucleus"] == "carbon"
    click("link")
    link = p.input_value("dialog textarea")
    assert "sources" not in link and "stations" not in link
    click("close")
    choose("nucleus", "helium")
    click("save")
    p.set_input_files(
        "#import",
        {"name": "simulation.json", "mimeType": "application/json", "buffer": snapshot},
    )
    p.wait_for_function("document.querySelector('#f-nucleus').value==='carbon'")
    p.goto("about:blank")
    p.goto(link, wait_until="networkidle")
    assert p.input_value("#f-nucleus") == "carbon"
    go("sites")
    for k in ["source", "conditions", "coverage"]:
        choose("comparison", k)
    for k in ["auger", "ta", "yakutsk"]:
        choose("site", k)
    click("clock")
    old = p.input_value("#f-utc")
    p.wait_for_timeout(1200)
    assert p.input_value("#f-utc") != old
    click("clock")
    go("sky")
    for k in ["moll", "hammer", "globe"]:
        choose("projection", k)
        p.locator("#plot").click()
        p.locator("#plot").press("ArrowRight")
    choose("coords", "gal")
    for k in ["day", "weight", "time", "common", "shared", "blind", "now"]:
        choose("layer", k)
    choose("horizon", "no")
    go("shower")
    choose("site", "auger")
    for k in ["inclined", "vertical", "combined"]:
        choose("sample", k)
    for k in ["cascade", "ground"]:
        choose("showerView", k)
    p.click("#plot")
    go("population")
    choose("size", 100000)
    done()
    print("worker", p.inner_text("#status"), flush=True)
    click("simulate")
    click("cancel")
    choose("size", 288)
    for k in ["point", "multiple", "custom", "gauss", "fisher", "gal", "dipole", "iso"]:
        choose("skyModel", k)
        done()
    for k in ["power", "broken", "custom", "mono"]:
        choose("spectrum", k)
        done()
    choose("mix", "custom")
    choose("compare", "equal")
    done()
    assert p.locator("svg.chart").count() == 7
    go("fit")
    for k in ["tri", "hex", "long", "yakutsk", "auger", "ta", "custom"]:
        choose("layout", k)
    xy = p.input_value("#f-stations")
    p.locator("#plot").click(position={"x": 180, "y": 160})
    assert p.input_value("#f-stations") != xy
    choose("layout", "square")
    for k in ["ls", "wls", "chi", "grid", "sphere"]:
        choose("method", k)
    click("manual")
    click("sweep")
    assert p.locator("svg.chart").count() == 4
    go("field")
    for k in ["forward", "back", "basic"]:
        choose("trace", k)
    for k in ["xz", "yz", "xy"]:
        choose("plane", k)
    go("learn")
    for i in range(1, 11):
        choose("lesson", i)
        p.fill("#prediction", "Test")
        click("answer")
        assert p.locator("#read table").count() == 1
    assert not errors, errors
    print("180 combinations and interactions passed")


with tempfile.TemporaryDirectory() as tmp:
    (Path(tmp) / "lab").symlink_to(root / "dist", target_is_directory=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=tmp)) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(
                    executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"]
                )
                checks(browser, f"http://127.0.0.1:{http.server_port}/lab/")
                browser.close()
        finally:
            http.shutdown()
