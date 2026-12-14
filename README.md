# Yakutsk Cosmic Rays

An independent bilingual scientific web application for ultra-high-energy cosmic-ray propagation, extensive air showers and anisotropy at the Yakutsk Extensive Air Shower Array.

New to the project? [Read the guide from physics to code](docs/HOW-IT-WORKS.md) or [open the interactive walkthrough](https://merevon.github.io/yakutsk--cosmic-rays/guide/).

## What is available

- **Overview** introduces the laboratory and its data sources.
- **Particle Simulator** uses seeded small-angle magnetic transport, a rotatable Earth view, a selectable observatory, the five-layer Linsley atmosphere and a schematic station response. Explore surface layouts for Yakutsk, Pierre Auger and Telescope Array. [Array design and sources](docs/OBSERVATORIES.md)
- **Sky Explorer** projects the same source and simulated arrival into ICRS and Galactic coordinates. Its catalogue interface provides smoothed counts, exposure, relative flux and signed local significance. Choose the energy threshold, sample cap, cap radius and display frame, and export a map as PNG or CSV. A labelled marker can overlay the simulated arrival while leaving the catalogue statistics unchanged.
- **Anisotropy Lab** returns the unweighted first-harmonic amplitude, phase and nominal p-value. A browser worker estimates the null and injected-signal distributions at a fixed seed. The precomputed sensitivity grid and the model sample tied to a simulated arrival are still available.
- **Research Results** distinguishes reproducible simulation benchmarks from observational analysis.
- **Methodology** documents algorithms, units, assumptions and masks.
- **About & Source Code** links this guide, [scientific validation](docs/SCIENTIFIC-VALIDATION.md) and the [research roadmap](docs/PROJECT-ROADMAP.md).

The opening demonstration catalogue is generated in JavaScript. The published sensitivity grid and PDF are simulation products. A supplied CSV stays in browser memory. The app has no API, analytics, login, build-time secrets or remote catalogue upload. Close the page to discard the imported catalogue.

## Migration audit

The original site combined two linked demonstrations: a seeded particle event with two arrival maps, and a precomputed sensitivity grid with a phase-linked example. The port retains the propagation equations, atmosphere, detector model, sensitivity data, Python generator and existing unit tests. The new catalogue analysis is a separate workflow. It takes its cuts, exposure, Rayleigh statistic and signed Li–Ma calculation from the revised notebook. The validation guide records the one numerical change in map smoothing and its measured effect. The static build and Pages workflow use relative URLs and do not require a hosting SDK or backend.

## Run locally

Requires Node.js 20+ and a static server. Python 3.11+ is needed only for scientific verification and the optional data generator. Use Python 3.12 to match CI.

~~~sh
node --test
node scripts/build-static.mjs
python -m http.server 8000 --directory dist
~~~

Open http://localhost:8000/. The project can be edited in VS Code. No npm dependencies are required. The build reproduces an allowlist of public files in dist/ and deletes prior generated output.

## Deploy to GitHub Pages

1. Push the project root to the repository's main branch.
2. In **Settings → Pages**, select **GitHub Actions** as the source.
3. Run **Verify and deploy GitHub Pages** from **Actions**, or push to main. Tests run on pull requests too; deploy runs only on main.
4. Open the URL from the github-pages environment. A project URL such as https://USER.github.io/REPOSITORY/ is supported because modules, workers, data and figures use relative paths.
5. Verify the public page before switching any existing links. The existing Vercel release is separate.

[GitHub Pages custom workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Use a local catalogue

Load either of these CSV schemas. Comma and semicolon separators are accepted. Angles are in degrees unless specified.

| Schema | Required columns | Units |
|---|---|---|
| Canonical | energy_eev, ra_deg, dec_deg, zenith_deg | Energy in EeV and angles in degrees |
| Notebook | sd_energy, sd_ra, sd_dec, sd_theta | log10(E/eV), right ascension and declination in degrees, cos(zenith) |

Select E strictly above the threshold and θ ≤ 60°. The sample cap is applied reproducibly without replacement. A cap of 0 uses all qualifying events. Sample provenance and applied parameters are recorded in the aggregate exports. Signed significance is local. Calibrated analysis of a real catalogue requires detector uptime and sidereal exposure.

## Project structure

~~~text
.github/workflows/pages.yml   Tests, static build and Pages artifact
src/particle/                 Seeded propagation, shower and stations
src/sky/                      Coordinates, single-particle maps and phase example
src/lab/                      Catalogue analysis, HEALPix, Rayleigh and live Monte Carlo
src/ui/                       Bilingual labels, theme and preferences
data/power-map.json           Precomputed simulation grid
assets/                       Downloadable scientific figure
scripts/                      Static build, original generator and Python reference
tests/                        Unit tests, scientific fixture and browser smoke test
docs/                         Validation and independent-project roadmap
dist/                         Generated publishing directory
~~~

## Reproduce the science and tests

~~~sh
python -m pip install -r requirements-validation.txt
python scripts/reference.py --check
node --test
node scripts/build-static.mjs
python -m playwright install chromium
python tests/smoke.py
python scripts/generate_data.py --output /tmp/yakutsk-power-map.json
~~~

The reference fixture uses a fabricated catalogue and independent healpy/NumPy/SciPy algorithms. To compare notebook functions as well, pass --notebook /path/to/large-scale-yakutsk-revised.ipynb to the Python reference. Browser tests serve the compiled site under a repository-style prefix and exercise language, theme, particle stages, local CSV, maps, Rayleigh inference, worker and downloads.

### Scientific limitations

The simulator is educational and conditions one trajectory on reaching Earth. Its fields, shower branches and station signals are schematic and do not provide calibrated reconstruction. Geometric exposure is uniform in right ascension in the present baseline. At Nside 16, direct disc sums differ near sharp boundaries from the notebook's spherical-harmonic smoothing. The two event-count scenarios in the precomputed sensitivity grid are illustrative simulation settings. The site's displayed research results do not assert detections from the experimental catalogue.

## Statistical robustness research

Open [Yakutsk Statistical Anisotropy](research/) for the catalogue audit, first and second harmonics, energy and zenith scans, time stability, live Monte Carlo and modelled systematics. The site distinguishes the reproducible demonstration, locally imported experimental data and Monte Carlo outputs. [Русское руководство](README_RU.md)

The local research stack includes reusable analysis modules, eight Jupyter notebooks, and a Python CLI. Python 3.12 matches CI and the dependency pins.

~~~sh
python -m pip install -r requirements-research.txt -r requirements-validation.txt
python scripts/research_analysis.py --output local-results/demo.json
python scripts/research_analysis.py --catalogue local-catalogues/Yakutsk_events_with_dates.csv --trials 100000 --output local-results/experiment.json
python scripts/research_analysis.py --model-grid --trials 100000 --output local-results/model-grid.json
python scripts/research_analysis.py --simulate --size 523 --amplitude 0.2 --phase 22 --alpha 0.05 --trials 100000
python -m unittest discover -s tests -p 'test_*.py'
python scripts/check_research.py
~~~

Research outputs are aggregate JSON. Use --reference-targets with a local JSON object whose optional keys are rows (number), period (two years), low (4 < E ≤ 8), and high (E > 8). Put n, amplitude (fraction), phase (degrees), or p in the low/high objects. Reported differences use the inputs supplied in that file. For local notebook runs, set the YAKUTSK_CATALOGUE environment variable or use the demonstration default.

| Path | Research contents |
|---|---|
| research/ and src/research/ | Static research page, chart export, catalogue analysis and workers |
| analysis/ | NumPy/Pandas/SciPy statistics, Astropy audit and batched simulations |
| notebooks/ | Clean entry points for the eight research topics |
| results/monte-carlo-baseline.json | Public model benchmarks from seeded ensembles |
| local-catalogues/, local-results/ | Ignored inputs and outputs on the local machine |

[Catalogue schema](docs/DATA-SCHEMA.md) · [Statistical methods](docs/STATISTICAL-METHODS.md) · [References](docs/REFERENCES.md)
