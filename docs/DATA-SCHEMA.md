# Catalogue formats and provenance

The browser accepts a header row and event rows in UTF-8. Use commas or semicolons as delimiters, and a decimal point. Quoted cells on a single line, empty optional cells and a UTF-8 BOM are supported. The research page and Python validate core records and skip exact repeated rows and invalid unique rows. Sky Explorer retains its original strict import. Keep observational files in local-catalogues/ or outside the repository.

| Column | Meaning | Validation and use |
|---|---|---|
| sd_energy | log₁₀(E/eV) | Converts to E/EeV = 10^(sd_energy−18). Comparisons at a cut use the original logarithm. |
| sd_theta | cos θ | In [−1, 1]. Derive θ in degrees and use θ ≤ 60° for standard cuts. |
| sd_ra, sd_dec | Right ascension and declination in degrees | α in [0°, 360°], with 360° wrapped to 0°. δ in [−90°, 90°]. Confirm reference frame and epoch before a physical analysis. |
| energy_eev, ra_deg, dec_deg, zenith_deg | Alternative canonical schema | Energy > 0 in EeV, angles in degrees, θ in [0°, 180°]. A complete canonical header takes precedence if both schemas appear. |
| sd_l, sd_b | Supplied Galactic longitude and latitude in degrees | Optional. Compare spherical separation from the ICRS rotation. 1° is a diagnostic flag with no effect on the event cut. |
| event_date | Calendar date | Optional. Accept YYYY-MM-DD or day-first DD.MM.YYYY and DD/MM/YYYY, with years 1900–2100. Invalid or missing dates stay in the non-temporal analysis. Calendar dates specify neither clock time nor a time scale. |
| gpstime | Raw numeric time field | Optional. Count missing, zero and nonnumeric cells. Require origin, scale, unit and time standard for time-of-day analysis. |
| sd_particle | Classification code | Optional. Report missing, zero and nonnumeric entries. Confirm the experiment's dictionary and classification procedure before interpreting it. |
| sd_exposure | Catalogue field | Optional diagnostic column. Ask for the field definition, units, live time and calibration before using it as a weight. |

Audit counts are computed on all rows, with exact string-row duplicates after whitespace trimming counted separately. Duplicate groups with changed columns or rounding require experiment-specific identifiers. The filter table shows the branches E > 2, E > 4, 4 < E ≤ 8 and E > 8 after the common zenith cut. Histograms separately report overflow outside their bin range. An all-present-zero flag indicates a value pattern. It cannot establish how the original export was assembled.

The demonstration catalogue is generated from a fixed seed, a power-law energy model, a projected-surface angular acceptance and an injected 18% RA harmonic at 130°. Synthetic dates are assigned independently and have no association with array operations. The Python and browser demonstrations use the same generator. The independent Python astronomical transformations use Astropy and the map reference uses healpy.

Real CSV files stay in browser memory or on the local Python machine. The research exports include aggregate quality checks, statistics and diagnostics. The leave-one-event-out result contains a distribution of influence magnitude and aggregate extrema. Share only approved aggregates. Source builds ship an allowlist and CI runs solely on synthetic catalogues.
