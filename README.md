# Cosmic Ray Observatory Lab

**Interactive cosmic-ray propagation, air-shower reconstruction and multi-observatory sky exposure.** An independent bilingual research and teaching project for ultra-high-energy cosmic rays.

[Live demonstration](https://merevon.github.io/yakutsk--cosmic-rays/) · [Русская версия](README_RU.md) · [Methods](docs/PHYSICS.md) · [Numerical verification](docs/VALIDATION.md)

![A 50 EeV proton approaching the Yakutsk array in the dark-theme simulation](docs/screenshots/journey-1366.png)

## Start an experiment

- **Particle journey** connects a seeded, conditional trajectory to UTC, the rotating Earth, the atmosphere and a schematic surface array. At Earth approach choose one of four estimators or compare them on identical station times. Each array in view gets its own simulated shower at the common direction and UTC. Try **Example · two arrays** for automatic fallback from Pierre Auger to Yakutsk and a second fit at Telescope Array. [Timing and selection details](docs/RECONSTRUCTION.md)
- **Sources** includes four nearby galaxies, three pulsars and a custom object. Compare the normalized power-law and cutoff spectra, try a Hillas diagram and send an object to the existing sky explorer. [V3 audit and implementation order](docs/AUDIT_V3.md)
- **Observatories and sky exposure** compare Yakutsk, Pierre Auger and Telescope Array. Select a cap, inspect its solid angle, compare simultaneous access with daily coverage and apply distinct Auger cuts.
- **Air showers and reconstruction** compare seven inclinations and recover arrival angles from timestamps. Change the layout, move the core, vary jitter or remove stations. Inspect residuals and angular errors.
- **Population and fields** simulate up to 100000 independent candidates per site in a worker or compare small-angle transport with free forward and backward Boris integration.
- **Learn** runs ten prediction exercises. **Research** opens advanced parameters. The [original simulator, catalogue, Rayleigh and Monte Carlo tools](classic.html) and [statistical research suite](research/) remain available.

## Quick start

Node.js 20+ and a static server suffice. The browser has no runtime package dependencies. Run from the repository root.

~~~sh
node --test
node scripts/build-static.mjs
python -m http.server 3000 --directory dist
~~~

Open http://localhost:3000/. The build replaces dist/ from a public allowlist. GitHub Pages serves the version on main after the verification workflow succeeds. To inspect an unmerged branch run it locally.

**Locally verified** · 52 JS tests · 6 Python tests · 11 executed notebooks · both Chromium suites including 160 workspace, viewport, language and theme combinations. See [measurements, commands and tolerances](docs/VALIDATION.md). [Before](docs/screenshots/before-1366.png) · [Phone](docs/screenshots/journey-360.png) · [Exposure](docs/screenshots/sky-1366.png) · [Fit](docs/screenshots/fit-1366.png)

## Architecture

~~~mermaid
flowchart TD
  UI["index.html · EN / RU · Explore / Research"] --> C["src/observatory · controls, sessions and export"]
  C --> T["Conditional transport or free Boris solver"]
  C --> G["Equatorial and local sky · UTC · three arrays"]
  T -->|conditional only| G
  G --> X["HEALPix · ROI · time intervals"]
  G --> S["Sphere atmosphere · educational signals"]
  S --> J["Journey · four estimators per eligible array"]
  C --> F["Known-core timing experiment · LS / WLS / sphere / grid"]
  C --> W["Worker · model populations and selection"]
  CSV["Local files only"] --> L["classic.html and research/ · audit, maps and Rayleigh"]
  P["Python reference, scripts and notebooks"] --> V["Independent checks and synthetic benchmarks"]
  F --> V
  X --> V
  W --> V
~~~

## Science and reproducibility

| Research question | Guide |
|---|---|
| How does charge affect transport? | [Magnetic propagation](docs/PHYSICS.md) |
| What part of the sky can each array see? | [Geometric exposure](docs/SKY-EXPOSURE.md) · [Sites](docs/OBSERVATORIES.md) |
| What changes at large zenith angles? | [Atmospheric depth and footprints](docs/INCLINED-SHOWERS.md) |
| How well can a front direction be fitted? | [Reconstruction](docs/RECONSTRUCTION.md) |
| What was generated and what survived? | [Population methods](docs/SIMULATION-METHODS.md) · [Parameter reference](docs/PARAMETERS.md) |
| What can a harmonic test establish? | [Statistical methods](docs/STATISTICAL-METHODS.md) · [Original validation](docs/SCIENTIFIC-VALIDATION.md) |

Use [the experiment protocols](docs/EXPERIMENTS.md) and [notebooks](notebooks/) with Python 3.12. The local research CLI remains available.

~~~sh
python -m pip install -r requirements-validation.txt -r requirements-research.txt
python scripts/validate_observatory.py
node scripts/benchmarks.mjs > benchmark.json
python scripts/research_analysis.py --output local-results/demo.json
python scripts/research_analysis.py --simulate --size 523 --amplitude 0.2 --phase 22 --alpha 0.05 --trials 100000
python scripts/check_notebooks.py
~~~

**Data boundary.** Only generated data, historical metadata and public reference material are included. Import canonical CSV (energy_eev, ra_deg, dec_deg, zenith_deg) or the notebook schema (sd_energy, sd_ra, sd_dec, sd_theta) locally. The latter uses log10(E/eV) and cos θ. See the [schema](docs/DATA-SCHEMA.md) and [walkthrough](docs/HOW-IT-WORKS.md). Exclude duplicates and preserve the original file. The legacy catalogue cut is strict E > Emin and θ ≤ 60°. Keep observational CSVs outside the public tree.

**Scope.** The field solver conserves energy. Detector counts and angular resolutions are teaching outputs. A geometric aperture alone cannot establish experimental exposure. No affiliation, source identification or discovery is claimed. [Limits and next work](docs/LIMITATIONS.md) · [Sources and asset usage](docs/REFERENCES.md) · [Citation](CITATION.cff). The upstream repository had no general redistribution licence. No new licence is asserted here.
