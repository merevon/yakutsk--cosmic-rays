# Statistical robustness methods

## Inherited analysis

The repository already had seeded propagation, a five-layer Linsley atmosphere, a schematic station response, ICRS/Galactic projection, HEALPix RING counts and Sommers exposure, signed Li–Ma maps, noncentral chi-square power and a precomputed Monte Carlo grid. The notebook and prior Python reference were reviewed against the JavaScript implementations. The event data cells refer to an external catalogue. The revised notebook's named functions can be evaluated against the reference's synthetic fixture. The new research page reuses the event decoder, strict energy cuts, trigonometric harmonic calculation and injection sampler.

## Harmonics and uncertainties

For order k, let Xᵢ = (2 cos(kαᵢ), 2 sin(kαᵢ)). The mean X is (aₖ,bₖ). Then rₖ = √(aₖ²+bₖ²) and φₖ = atan2(bₖ,aₖ)/k modulo 360°/k. The zero vector has undefined phase. Direct sums use radians and individual arrival directions. Display histograms integrate the fitted Fourier expansion over each bin. A truncated expansion can be negative for some phases.

For independent isotropic angles, both components have variance 2/N. The large-sample statistic Z = Nrₖ²/4 is exponentially distributed with mean 1. Its survival exp(−Z) is the nominal p-value. For finite samples the empirical isotropic p-value uses (1 + number of Z_sim ≥ Z_obs)/(M + 1). The asymptotic null amplitude CDF is 1 − exp(−Nr²/4). A fitted amplitude has a positive mean even at zero signal. Under this null approximation its mean is √(π/N).

Estimate the sample covariance S of Xᵢ. Component errors are √(Sⱼⱼ/N). For N ≥ 30 use a circle enclosing the large-sample 95% joint Wald ellipse, with radius q = √[χ²₂(.95) λ_max(S)/N]. The projection onto r is [max(0,r−q), min(2,r+q)]. Its upper endpoint is the reported conservative 95% upper limit. For N < 30 the radius is 4√[ln(4/.05)/N] from Hoeffding's inequality, a union bound over two components and the diagonal of their confidence square. When q < r, the phase half-width is arcsin(q/r)/k. If q ≥ r the region reaches zero and the phase is unconstrained. This construction estimates a confidence region of the vector and works at the amplitude boundary. Its Wald form is asymptotic, and the projected upper limits overcover in the tested scenarios.

[Primary sources and how they are used](REFERENCES.md)

## Selection and the look-elsewhere effect

Intervals use E_low < E ≤ E_high, with an open upper interval. Thresholds use strict E > E_min. Fix the sample's energy and zenith metadata and draw one isotropic RA per event in each realization. Evaluate the identical nonempty cuts in each trial and record the maximum Z over the scan family. Comparing the simulated maxima to the observed maximum calibrates the minimum nominal p. The joint scan covers the union of the shown disjoint intervals, thresholds, zenith cuts and energy × zenith grid. Separate choices of harmonic, cuts or diagnostics after inspecting the data expand the search. Monte Carlo resolution is 1/(M+1). The declared null assumes independent RA values uniform conditional on the fixed metadata.

Temporal diagnostics subset to available calendar dates and report this count. Yearly and eventwise omissions subtract contributions from sums. Time-series outputs describe selected counts, date groups and statistical leverage. Exposure-weighted rates require detector live time. Calendar dates alone leave the solar, sidereal and anti-sidereal time-of-day tests pending.

## Sensitivity

The normalized density f(α) = [1 + A cos(α−α₀)]/(2π), with 0 ≤ A ≤ 1, is drawn by uniform rejection. An independent isotropic ensemble calibrates false-alarm rates. Conditional on the injected first harmonic the constant-covariance approximation gives 2Z ∼ χ²₂(λ) where λ = NA²/2. Evaluate survival at −2 log α_test. Inverting it in N gives the event requirements. The approximation neglects the order-A² variance change along the signal vector. Power in Monte Carlo is binomial and is reported with a 95% Wilson interval. The phase error is wrapped to [−180°,180°) before RMS. At A = 0 an injected phase has no definition. In the browser Web Workers process ensembles and post batch progress. Cancellation stops the worker. Use Python for large ensembles or smaller p-value resolution.

## Systematic scenarios

The input energy is a synthetic power law on 2–200 EeV and a configurable RA harmonic has amplitude A above 8 EeV and 0.35A below. Directional acceptance uses rejection proportional to 1 + B cos α. The seasonal scenario weights month m by 1 + S cos(2πm/12) and applies an RA acceptance 1 + 0.25 cos(α−2πm/12). The directional term rotates through the year and can leave a residual when month weights differ. A shifted threshold acts on reconstructed energy. The energy error is Gaussian in ln E and the direction error is Gaussian in α. The small-sample scenario keeps every third generated event. The stress test adds a specified number of aligned arrivals at phase α₀ + 90° as a model for extreme leverage. The combined scenario applies the rate, direction, energy, threshold and aligned-event perturbations. All nuisance parameters are illustrative. No array-resolution calibration is inferred.

Sommers exposure follows the declination-dependent integral of projected acceptance over hour angle, with uniform sidereal coverage, the given latitude and a sharp zenith cut. Exposure in local sidereal time is measured independently from operation and efficiency. The baseline new statistical tools use uniform RA exposure. A weighted harmonic and East–West or shuffling checks require additional experiment metadata.
