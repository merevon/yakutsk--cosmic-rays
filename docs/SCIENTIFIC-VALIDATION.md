# Scientific validation

The original catalogue checks below are retained. See [Observatory Lab verification](VALIDATION.md) for all eleven notebooks and the new physics controls.

## Scope and provenance

The portfolio preserves the existing seeded particle propagation, shower, schematic detector response, coincident sky markers, and 160-cell sensitivity grid. The interactive survey imports a user-supplied catalogue locally or generates a deterministic demonstration catalogue from a geometric acceptance, a power-law energy distribution and a synthetic right-ascension harmonic. Modelled particles, demonstration catalogues, and user-supplied observations are labelled separately. The deployed build contains no observational catalogue.

## Comparison with large-scale-yakutsk-revised.ipynb

| Quantity | Notebook convention | Browser expression |
|---|---|---|
| Event selection | θ ≤ 60°, strict E > Emin. sd_energy is log10(E/eV) and sd_theta = cos θ. | Same units, inclusive zenith limit and strict energy threshold. Notebook-format energy thresholds are applied in log units. An optional cap samples without replacement using a fixed seed. |
| Geometric exposure | Sommers exposure at latitude 61.7°, normalized over equal-area pixels. | Same expression and normalization on HEALPix RING Nside 16. A catalogue's actual efficiency and sidereal uptime require separate inputs. |
| Count and exposure smoothing | Top-hat beam convolved in spherical harmonics, then rescaled to a circular region. | Direct sums of equal-area pixels whose centres lie in the closed spherical disc. This method produces integer on-counts and nonnegative exposure, with boundary quantization. |
| Relative flux and significance | N_on/(N f) and signed Li–Ma with ON/OFF exposure ratio f/(1-f). | Same equations, with masked directions outside geometric coverage. The scale clips colors only. Inspection and exports contain the unclipped values. Significance is local. |
| First harmonic | r = 2 hypot(Σcos α, Σsin α)/N, phase from atan2 and p ≈ exp(-Nr²/4). | Same unweighted statistic and exponential approximation. A zero-amplitude result has undefined phase. |
| Detection power | Seeded Monte Carlo at a nominal p threshold. | Same reference grid plus new live Monte Carlo and a large-N noncentral chi-square approximation with two degrees of freedom and noncentrality N A²/2. This approximation neglects the order-A² change in variance. |

## Independent checks

- The Python reference builds a fixed synthetic catalogue and uses healpy, NumPy and SciPy to compute RING centres, top-hat disc sums, Rayleigh statistics, Li–Ma values and analytic power. Expected outputs are checked by the JavaScript test suite.
- The reference also compares direct sums with the notebook's harmonic kernel at Nside 16 and radius 45°. This comparison excludes cap fractions below 0.05 and expected counts below 1. Pixel differences are expected near sharp boundaries.
- The 256 selected synthetic events gave a Rayleigh amplitude of 4.09337%, a phase of 150.87042° and p = 0.89831324 in both implementations. The browser matches the independent direct-sum Python values tested by the suite to within 10⁻¹⁰. Comparing Python's direct sum with the notebook's harmonic kernel over 1,504 pixels gave a median absolute relative-flux difference of 0.0101 and an RMS local-significance difference of 0.139σ.
- Passing --notebook /path/to/large-scale-yakutsk-revised.ipynb uses selected notebook functions in the reference calculation. The notebook and raw observations are not required for normal builds.
- The live worker estimates the empirical isotropic p-value with the finite-ensemble correction (k+1)/(M+1). Calibration depends on the seed, number of trials, selection and null model.
- The original Python generator can regenerate data/power-map.json. Use an external output path to compare without overwriting the bundled table.

Telescope-level reconstruction, uptime-weighted exposure and confirmation of observational anisotropy are separate scientific measurements.

## References

- [Yakutsk-analysis reference implementation: Pierre Auger Open Data](https://opendata.auger.org/analysis.php)
- [Sommers, Astroparticle Physics 14 (2001), 271–286](https://doi.org/10.1016/S0927-6505(00)00130-4)
- [Li & Ma, Astrophysical Journal 272 (1983), 317, equation 17](https://doi.org/10.1086/161295)
- [HEALPix: equal-area spherical pixelization](https://healpix.sourceforge.io/)
- [Auger first harmonic in right ascension, Science 357 (2017)](https://doi.org/10.1126/science.aan4338)

## Statistical robustness checks

- The shared demo has 2,800 synthetic events. Independent Python and JavaScript implementations agree to numerical tolerance 10⁻¹⁰ on selection, both harmonics, uncertainty bounds, all 77 cut summaries and the temporal diagnostics. Astropy audits the Galactic transformation for local catalogues in Python.
- The E > 8 EeV, θ ≤ 60° demo subset has 243 events. Its first harmonic gives 10.43784%, 89.96540°, nominal p = 0.515890. The second gives 15.13401%, 105.93382°, nominal p = 0.248725. Both confidence regions include the origin. These are sample outputs of synthetic data.
- The experiment catalogue was unavailable for this development pass. Event-count and observed harmonic comparisons require the catalogue. The optional CLI reference-targets input keeps those checks separate from the calculation.
- In the committed PCG64 benchmark, seven scenarios at N = 288 use 100,000 signal and 100,000 isotropic draws per amplitude. At A = 20% and test level .05, detection power was 56.545%, with a 95% Wilson interval of approximately 56.24–56.85%. Under the same null ensemble false detections were 5.072%. Independent trials at A = 0 gave 5.057% in the signal generator and 4.949% in its separate null generator.
- The coefficient-ellipse envelope at N = 288 covered the injected vector in 95.52–95.76% of trials across A from 0 to 30%, with amplitude upper-limit coverage of 99.77–100%. The wider coverage of the upper endpoint follows from projection and the boundary at zero. The N = 10 bounded-variable fallback covered all tested vectors at A = .20 and produced a wide interval.
- The overlap test calibrates one isotropic angle per event shared by every applicable cut. A local empirical p-value at the selected minimum and the corresponding global p-value use the same observed statistic. Other families can have different selected maxima.
- Eight clean Jupyter notebooks execute against synthetic data in CI. The browser test checks catalogue privacy, worker cancellation, plot exports, internationalized views, filters, and desktop/mobile navigation under a GitHub Pages-style subpath.

[Statistical methods](STATISTICAL-METHODS.md) · [Data schema](DATA-SCHEMA.md) · [References](REFERENCES.md)
