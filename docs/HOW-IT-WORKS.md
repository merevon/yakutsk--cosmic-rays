# How Yakutsk Cosmic Rays works

For the UTC-linked laboratory, see [sky exposure](SKY-EXPOSURE.md), [timing](RECONSTRUCTION.md) and [experiments](EXPERIMENTS.md). This page describes the retained classic tools.

[Русская версия](HOW-IT-WORKS_RU.md) · [Interactive guide](https://merevon.github.io/yakutsk--cosmic-rays/guide/)

Start with **A = 20% and N = 288** on the sensitivity map. Its color is the fraction of model samples that crossed the nominal threshold p < 0.05. Set A to zero to see the simulated false-positive rate. A sky map answers a different question by showing where directions are observed and how counts compare with an exposure model.

## Follow one result from formula to figure

| Step | Scientific calculation | Implementation |
|---|---|---|
| Select events | E/EeV = 10^(sd_energy−18) and θ = arccos(sd_theta). Standard cuts use θ ≤ 60° and strict lower energy bounds. | [Browser CSV](../src/lab/catalogue.mjs) · [Python audit](../analysis/data.py) |
| Fit a harmonic | aₖ = (2/N) Σ cos(kαᵢ), bₖ = (2/N) Σ sin(kαᵢ). Take the vector length for amplitude and atan2(bₖ,aₖ)/k for phase. Under uniform RA coverage, p ≈ exp(−Nrₖ²/4). | [Browser Rayleigh](../src/lab/rayleigh.mjs) · [Python harmonics](../analysis/harmonics.py) · [Notebook](../notebooks/02_rayleigh_analysis.ipynb) |
| Simulate sensitivity | Draw α from [1+A cos(α−α₀)]/(2π). For M trials and K detections, power is K/M with MC standard error √[P̂(1−P̂)/M]. | [Generator](../scripts/generate_data.py) · [Grid JSON](../data/power-map.json) · [Heatmap renderer](../src/heatmap.mjs) |
| Map the sky | Sum counts and normalized Sommers exposure in a cap of equal-area pixels. Relative flux is C/(Nf), with signed Li–Ma significance from C and N−C. Rotate to the selected frame and apply Hammer projection. | [HEALPix and map statistics](../src/lab/maps.mjs) · [Coordinates](../src/sky/coordinates.mjs) · [Renderer](../src/lab/map-view.mjs) |
| Trace a particle | Convert rigidity to a Larmor radius, simulate small angular kicks and integrate slant depth X = ∫ρ ds. Sample the first interaction, use a parametric longitudinal profile and model station counts. | [Model equations](../src/particle/model.mjs) · [Trajectory, shower and station drawings](../src/particle/views.mjs) |
| Check robustness | Rerun each selection. Monte Carlo reuses one angle per event across overlapping cuts. Time diagnostics subtract the contribution of the omitted year or event. | [Browser statistics](../src/research/statistics.mjs) · [Python study](../analysis/study.py) · [Notebooks](../notebooks/) |

## Build the figures

The browser reads discrete grid values from JSON and renders cells in Canvas. It linearly interpolates between adjacent amplitudes to locate the first 80% crossing. The research page draws its own SVG from aggregate results and can export SVG or rasterize it to PNG. Publication plots are computed in Python with Matplotlib from the corresponding aggregate JSON.

~~~sh
python -m pip install -r requirements-validation.txt -r requirements-research.txt
python scripts/generate_data.py --trials 20000 --seed 20261207 --output local-results/power-map.json
python scripts/research_analysis.py --output local-results/demo.json
python scripts/research_analysis.py --systematics --size 1200 --trials 2000 --energy 4 --amplitude 0 --output local-results/systematics.json
python scripts/research_figures.py --analysis local-results/demo.json --systematics local-results/systematics.json
python scripts/check_research.py
node scripts/build-static.mjs
~~~

The example uses a synthetic catalogue and the tracked model benchmark. Keep an experimental CSV local and verify exposure and calibration before interpreting anisotropy. [Data schema](DATA-SCHEMA.md) · [Detailed statistical methods](STATISTICAL-METHODS.md) · [Scientific references](REFERENCES.md) · [Validation](SCIENTIFIC-VALIDATION.md)
