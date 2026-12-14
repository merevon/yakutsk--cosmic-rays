# Population simulation and catalogue separation

[Worker](../src/observatory/population-worker.mjs) · [Generator](../src/observatory/ensemble.mjs) · [Random stream](../src/random.mjs)

Each site receives N independent candidates from the same incident law. A 32-bit seed controls the generator. Streams use seed + 7919 × site index modulo 2³². Simultaneous visibility never means three detections of the same primary.

## Incident sky

- Isotropy uses RA = 360 U and sin δ = 2V − 1 for independent uniform U,V.
- The dipole draws z = cos ψ by rejection with weight 1 + d z about an equatorial axis. Azimuth about that axis is uniform. A three-dimensional dipole d is not the first harmonic amplitude in RA.
- A point direction, three equally weighted directions (chosen centre, 266.4°/−28.94°, 83.63°/22.01°), or a local list of RA Dec pairs with equal sampling probability.
- Gaussian spread uses a Rayleigh tangent radius σ√(−2 ln U) truncated at π, mapped onto the sphere along a random bearing. It approaches a two-dimensional Gaussian at small angles. The Fisher law is exactly proportional to exp(κ cos ψ) in solid angle, with κ = 1/σ² in radians.
- The Galactic band is uniform in Galactic longitude and sin b within a chosen half-width. Its display frame is precessed to date.

For a power law E⁻ᵞ between a and b sample [a¹⁻ᵞ + U(b¹⁻ᵞ − a¹⁻ᵞ)]¹⁄⁽¹⁻ᵞ⁾. Broken spectra first select the side by its integrated weight, matching the density continuously at the break. The range is 1–1000 EeV. Monoenergetic and discrete custom spectra are available. Mass labels 1, 4 and 56 are sampled by normalized weights. They are recorded for stratification. The population timing response is mass independent.

## Selection

1. Sample a primary and uniform sidereal phase. Shifting RA by minus the phase is equivalent to advancing the local clock.
2. Apply only the geometric zenith cut to obtain accessible events.
3. Require true E ≥ Emin.
4. Accept with probability cos θ **once**. Smear energy by multiplying by exp(σ G − σ²/2), G a standard normal. Apply the user-set measured-energy threshold. This is a hypothetical trigger.
5. Fit a plane using six virtual counters on a ring with radius set by the illustrative site spacing and independent time noise. Discard singular or unphysical fits.
6. Apply the zenith cut to the fitted direction. Truth is used only for simulation diagnostics.
7. For equal counts take the shortest accepted prefix across the three independent streams. It can be empty. For a common incident fluence F integrated over direction and time, report F A Nquality / Nincident as an ideal model expectation. Fluence combines rate and period. The raw accepted count is a simulation sample size.

For isotropic input and ideal efficiency the local distribution is proportional to sin θ cos θ within the cut. The stage fractions use generated events as denominator. The trigger curves use geometrically accessible events, including losses at the energy threshold. Mean angular error uses quality-passing events before matching. Paired histograms use the final set. An empty bin has no estimated efficiency.

## Real catalogues

The [classic catalogue](../classic.html#catalogue) uses the [same audit](../src/research/data.mjs) as the research tools. Exact duplicate parsed rows are removed before validation. Only records with valid energy and coordinates are retained. The original file stays unchanged. An optional 80/20 seeded split is performed on the ordered valid rows before any energy, zenith or sample-size cuts. Changing row order changes membership. Keep the seed and row order fixed across scans. The cap subsamples without replacement. The JSON summary includes row counts, exclusions, split, seed and cuts. The research page offers a more detailed column audit. Private imports do not enter the population worker or share links. See [schema](DATA-SCHEMA.md) and [statistical methods](STATISTICAL-METHODS.md).
