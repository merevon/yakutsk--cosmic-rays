"""Browser smoke test of the built site under a GitHub Pages-style subpath."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import tempfile
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
screenshots = os.getenv("YAKUTSK_SCREENSHOTS")
browser_path = os.environ.get("CHROMIUM_PATH")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, _format, *args):
        pass


def assert_download(page, selector, filename, check=None):
    with page.expect_download() as downloaded:
        page.locator(selector).click()
    value = downloaded.value
    assert value.suggested_filename == filename
    data = value.path().read_bytes()
    assert data
    if check:
        check(data)


def set_number(page, selector, value):
    element = page.locator(selector)
    element.fill(str(value))
    element.press("Tab")


def check_map_csv(data):
    assert len(data.splitlines()) == 3073
    assert b"sample_cap,sampling_seed" in data.splitlines()[0]


def check_map_png(data):
    assert data.startswith(b"\x89PNG")


def desktop(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(10000)
    assert page.goto(url, wait_until="networkidle").status == 200
    assert page.locator("html").get_attribute("lang") == "en"
    assert page.locator("#stage-title").inner_text() == "Path from the source"
    assert "Demonstration" in page.locator("#catalogue-provenance").inner_text()
    assert page.locator("[id]").evaluate_all("nodes => new Set(nodes.map(x => x.id)).size === nodes.length")
    assert page.locator("#power-value").inner_text() == "57.1 %"
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    for route in ["src/app.mjs", "src/lab/mc-worker.mjs", "data/power-map.json", "docs/README.md"]:
        assert page.request.get(url + route).ok
    for route in ["vercel.json", "dataSummaryInclined22.csv", "tests/reference.json", ".git/config"]:
        assert page.request.get(url + route).status == 404

    page.get_by_role("button", name="Launch particle").click()
    page.wait_for_function(
        "document.querySelector('#tab-detector').getAttribute('aria-selected') === 'true'",
        timeout=17000,
    )
    page.wait_for_function("document.querySelector('#progress').value === '1000'")
    assert "4 / 19" in page.locator("#metrics").inner_text()
    page.get_by_role("button", name="Station 7", exact=True).click()
    assert page.locator("#detail-title").inner_text() == "Station 07"
    page.locator("#tab-atmosphere").click()
    assert "22.9 km" in page.locator("#metrics").inner_text()
    page.locator("#tab-atmosphere").press("Home")
    assert page.locator("#stage-title").inner_text() == "Path from the source"
    page.locator("#play").click()
    assert page.locator("#play").get_attribute("aria-label") == "Pause"
    page.locator("#play").click()
    assert page.locator("#play").get_attribute("aria-label") == "Resume stage"
    page.locator("#progress").press("End")
    assert page.locator("#progress").input_value() == "1000"

    page.locator("#nucleus").select_option("custom")
    assert page.locator("#custom-fields").is_visible()
    page.locator("#mass-number").fill("4")
    assert not page.locator("#charge-number").evaluate("input => input.checkValidity()")
    page.locator("#charge-number").fill("2")
    assert page.locator("#charge-number").evaluate("input => input.checkValidity()")
    page.locator("#nucleus").select_option("proton")
    assert page.locator("#custom-fields").is_hidden()

    page.locator("#angle").press("ArrowRight")
    assert page.locator("#angle-readout").inner_text() == "29°"
    page.locator("#simulation-form summary").click()
    seed = page.locator("#seed").input_value()
    page.locator("#new-event").click()
    assert page.locator("#seed").input_value() != seed
    page.locator("#intergalactic").uncheck()
    page.locator("#galaxy").uncheck()
    page.locator("#source-ra").fill("245")
    page.get_by_role("button", name="Launch particle").click()
    assert "245.0°" in page.locator("#equatorial-arrival").inner_text()
    assert page.locator("#phase-value").inner_text() == "245.0°"

    for target in ("overview", "particle", "sky", "rayleigh", "results", "methodology", "about"):
        page.locator(f".lab-navigation a[href='#{target}']").click()
        assert page.evaluate("location.hash") == "#" + target

    for layer in ("exposure", "flux", "significance", "count"):
        page.locator("#map-layer").select_option(layer)
        assert page.locator("#map-unit").inner_text()
    page.locator("#map-frame").select_option("galactic")
    catalogue_map = page.locator("#catalogue-map")
    original_map = catalogue_map.evaluate("canvas => canvas.toDataURL()")
    page.locator("#show-arrival").check()
    assert "Simulated arrival shown" in page.locator("#survey-arrival-status").inner_text()
    assert catalogue_map.evaluate("canvas => canvas.toDataURL()") != original_map
    set_number(page, "#map-radius", 30)
    set_number(page, "#catalogue-cap", 150)
    assert page.locator("#rayleigh-n").inner_text() == "150"
    catalogue_map.click()
    assert "l" in page.locator("#pixel-value").inner_text()
    assert_download(page, "#map-export", "yakutsk-sky-map.csv", check_map_csv)
    assert_download(page, "#map-png", "yakutsk-sky-map.png", check_map_png)

    set_number(page, "#mc-trials", 200)
    set_number(page, "#mc-amplitude", 18)
    set_number(page, "#mc-seed", 77)
    page.locator("#mc-run").click()
    page.locator("#mc-results").wait_for()
    assert "%" in page.locator("#mc-analytic").inner_text()
    def check_rayleigh(data):
        result = json.loads(data)
        assert result["selection"]["catalogue"] == "demonstration"
        assert result["rayleigh"]["n"] == 150
        assert result["monte_carlo"]["seed"] == 77
    assert_download(page, "#rayleigh-export", "yakutsk-rayleigh-summary.json", check_rayleigh)

    page.locator("#catalogue-file").set_input_files({
        "name": "local-check.csv", "mimeType": "text/csv",
        "buffer": b"energy_eev,ra_deg,dec_deg,zenith_deg\n8,0,45,20\n12,90,35,25\n14,180,25,60\n15,270,65,61\n"
    })
    page.wait_for_function("document.querySelector('#catalogue-provenance').textContent.includes('Local')")
    set_number(page, "#energy-cut", 8)
    assert page.locator("#rayleigh-n").inner_text() == "2"
    assert page.locator("#rayleigh-p").inner_text() == "0.3679"
    assert page.locator("#mc-results").is_hidden()
    page.locator("#catalogue-file").set_input_files({"name": "bad.csv", "mimeType": "text/csv", "buffer": b"bad\n5"})
    page.locator("#catalogue-error").wait_for(state="visible")
    page.locator("#use-demo").click()
    assert "Demonstration" in page.locator("#catalogue-provenance").inner_text()

    page.locator('button[data-sample="523"]').click()
    assert page.locator("#power-value").inner_text() == "83.8 %"
    page.locator("#heatmap").focus()
    page.keyboard.press("ArrowLeft")
    assert page.locator("#amplitude-value").inner_text() == "18 %"
    page.locator("#amplitude").press("ArrowRight")
    assert page.locator("#amplitude-value").inner_text() == "20 %"
    page.locator('button[data-sample="288"]').click()
    assert page.locator("#power-value").inner_text() == "57.1 %"
    assert page.locator("#sample-size option:checked").inner_text() == "288"
    assert_download(page, "#download", "yakutsk-rayleigh-power.csv")
    assert page.request.get(url + "assets/rayleigh-power-map.pdf").ok

    page.locator("#theme-choice").click()
    assert page.locator("html").get_attribute("data-theme") == "dark"
    page.locator("#language-choice").select_option("ru")
    assert page.locator("html").get_attribute("lang") == "ru"
    assert "Демонстрационный" in page.locator("#catalogue-provenance").inner_text()
    page.locator("#tab-detector").click()
    assert page.locator("#stage-title").inner_text() == "Отклик детекторов"
    page.get_by_role("button", name="Станция 7", exact=True).click()
    assert page.locator("#detail-title").inner_text() == "Станция 07"
    page.reload(wait_until="networkidle")
    assert page.locator("html").get_attribute("lang") == "ru"
    assert page.locator("html").get_attribute("data-theme") == "dark"
    assert "Демонстрационный" in page.locator("#catalogue-provenance").inner_text()
    assert not errors, errors


with tempfile.TemporaryDirectory() as temporary:
    browser_root = Path(temporary)
    (browser_root / "yakutsk-portfolio").symlink_to(root / "dist", target_is_directory=True)
    handler = partial(QuietHandler, directory=temporary)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/yakutsk-portfolio/"
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=browser_path, args=["--no-sandbox"])
                page = browser.new_page(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
                desktop(page, url)
                if screenshots:
                    page.locator("#language-choice").select_option("en")
                    page.locator("#theme-choice").click()
                    page.evaluate("window.scrollTo(0,0)")
                    page.screenshot(path=str(Path(screenshots) / "overview.png"))
                    page.locator("#catalogue").screenshot(path=str(Path(screenshots) / "catalogue.png"))
                mobile = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
                mobile.goto(url + "?lang=ru", wait_until="networkidle")
                assert mobile.locator("html").get_attribute("lang") == "ru"
                assert mobile.evaluate("document.documentElement.scrollWidth === window.innerWidth")
                mobile.locator("#tab-atmosphere").click()
                assert mobile.locator("#stage-title").inner_text() == "Атмосферный ливень"
                mobile.locator("#map-layer").select_option("significance")
                mobile.locator("#map-frame").select_option("galactic")
                assert "σ" in mobile.locator("#map-unit").inner_text()
                if screenshots:
                    mobile.evaluate("window.scrollTo(0,0)")
                    mobile.screenshot(path=str(Path(screenshots) / "mobile.png"))
                browser.close()
        finally:
            server.shutdown()

print("Browser smoke tests passed on desktop and mobile under /yakutsk-portfolio/.")
