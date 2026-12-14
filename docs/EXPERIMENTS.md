# Reproducible experiments

Open **Learn**, select a question, record a prediction, then run. The prediction stays in the page. A changed seed changes random trials. The other guided inputs are fixed and displayed. Full exploration uses the corresponding workspace. Run `node scripts/benchmarks.mjs` to print the same ten scenarios and more diagnostics in JSON.

| Question | Controlled change | Result for seed 42 |
|---|---|---|
| Iron or proton? | 100 EeV at 45 Mpc, weak fields | 0.07418° for p, 1.92788° for Fe |
| What sets coverage? | Site and outer cut | 48.52%, 70.97%, 54.72%, 85.23% in listed order |
| Can Yakutsk see the Galactic centre? | δ = −28.94° | No, minimum zenith 90.64° |
| What changes at 75°? | Same atmospheric profile, 1.4 km ground | X increases from 875.48 to 3331.91 g cm⁻² |
| What if stations fail? | 0 to 85% offline probability | Mean error rises from 0.00677° to 0.02531° |
| What if time noise grows? | 0 to 100 ns nominal jitter | Mean error rises from roundoff to 0.06769° |
| Can 288 events reveal a harmonic? | A = 20%, nominal α = 0.05 | Approximate power 56.55%, distinct from the original finite Monte Carlo grid |
| Is the front curved? | Fit the spherical injection both ways | Plane 0.25551°, sphere 0.00677° mean error |
| When do two arrays overlap? | Yakutsk and TA, RA 125°, Dec 30° | 1.21995 simultaneous sidereal hours per day |
| Which geometry is best? | Four synthetic footprints | 0.00677°, 0.00905°, 0.01116°, 0.00738° mean errors |

Timing exercises use 24 seeds starting at 42, h = 20 km, θ = 28°, azimuth 90°, 50 EeV, core (90,110) m, 500 m pitch and nominal jitter 10 ns unless varied. Successful fits only. These values are sensitivity examples, not measured angular resolutions. The layout study varies both geometry and count. A fair comparison of geometry alone fixes count, instrumented area and thresholds.

## Sharing

Save up to three recent local settings and compare their changed parameters and displayed readings. Export JSON to reproduce on another computer. CSV contains workspace-specific numeric output, with synthetic events only in the population view. Export the plot to PNG, a native comparison chart to SVG where available, or save the local HTML report. Keep a note of the commit, browser and seed. Never paste private event catalogues into a source-list field.
