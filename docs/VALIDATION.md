# Validation record

The baseline was main at `1849c9d`. The updated laboratory was tested locally with Node 24, Python 3.12 and headless Chromium under a project subpath. The Pages workflow uses Node 22. These checks cover model consistency and software behavior. An experiment-specific response would require a separate validation data set.

## Independent checks

| Test | Result | Acceptance criterion |
|---|---:|---:|
| Equatorial to horizontal versus Astropy, 36 site/time/direction cases | maximum separation 0.00115151° | <0.01° |
| Galactic conversion versus FK5 of date to Galactic | maximum 0.00002048° | <0.001° |
| Atmospheric column versus SciPy piecewise quadrature, 7 angles | maximum 0.07941 g cm⁻² | <0.3 g cm⁻² |
| Weighted plane versus NumPy least squares, 30% nominal offline | maximum angle component difference 5.69 × 10⁻¹⁴° | <10⁻⁸° |
| Noiseless plane and spherical fits, including 42% offline probability | error <10⁻⁷° on tested directions | <10⁻⁷° |
| Uniform quarter orbit, 50 and 100 steps | endpoint error 1.39638 × 10⁻⁴ and 3.49133 × 10⁻⁵ Mpc | ratio >3.99 |
| Uniform quarter orbit, 400 steps | maximum fractional momentum drift 1.45 × 10⁻¹⁵ or less | <10⁻¹² |
| Geometric weight integrated over 8000 equal sine-declination bins | matches aperture divided by area | absolute error <10⁻⁴ |

The angular comparison uses Astropy TETE to pressure-free AltAz with offline IERS data. The browser approximates UT1 by UTC and uses mean sidereal time. True and mean equinox, polar motion and time-scale differences explain why exact equality is not expected. These tests are neither an all-epoch accuracy claim nor an experimental uncertainty.

## Geometric controls

| Scenario | Daily sky | Hours at δ = +30° |
|---|---:|---:|
| Yakutsk 60° | 48.51669% | 10.88407 |
| Telescope Array 45° | 54.71877% | 7.24916 |
| Auger 60° | 70.97260% | 0 |
| Auger 80° | 85.23171% | 6.56771 |

## Reproduce

~~~sh
python -m pip install -r requirements-validation.txt -r requirements-research.txt
python -m playwright install chromium
node --test
node scripts/build-static.mjs
python scripts/reference.py --check
python scripts/check_research.py
python scripts/validate_observatory.py
python -m unittest discover -s tests -p 'test_*.py'
python scripts/check_notebooks.py
python tests/smoke.py
python tests/observatory_browser.py
node scripts/benchmarks.mjs > benchmark.json
~~~

Local run passed 48 JavaScript tests, 6 Python tests, 11 clean notebooks, the reference comparisons and both browser scripts. For an installed Chromium set CHROMIUM_PATH. The new browser test checks 8 workspaces × 5 viewports × 2 locales × 2 themes = 160 cases for rendering, width and invalid output. It exercises playback, clock, maps, detector placement, workers, downloads, JSON restore, shared links and all ten lessons. The viewport set is 360×800, 768×1024, 1366×768, 1920×1080 and 2560×1440. This is automated Chromium coverage. Physical phones, alternate engines and assistive-technology audits remain separate checks.

With default synthetic settings and seed 42, 100000 incident draws per array left 18772, 18785 and 12635 quality events in Yakutsk, Auger and Telescope Array order. One Chromium worker run took 543 ms for the three arrays including transfer. This is a local observation, not a latency guarantee. [Earlier catalogue and statistical verification](SCIENTIFIC-VALIDATION.md)
