# Scope and outstanding work

| Component and evidence level | What can be inferred | What remains open |
|---|---|---|
| Observatory metadata · published descriptions | Approximate baseline area, location and historical configuration | Surveyed station coordinates, uptime, time-varying infill, cuts, atmospheric and detector calibrations |
| Sky · analytic and numerical geometry | Solid angle, centre intervals, ideal relative projected exposure | Time-dependent real efficiency, experimental absolute exposure, terrain, weather and high-precision Earth orientation |
| Propagation · conditional approximation or numerical Lorentz motion | Deflection scales, curvature, integration error, simulated delays | Calibrated source, Galactic and extragalactic field models, cosmological transport, particle interactions |
| Shower · educational profile | Slant depth in the specified atmosphere, illustrative footprints and signals | Full particle cascade, model-comparison uncertainties, calibrated trigger probabilities and inclined muon templates |
| Fit · numerical, known core and h | Timing sensitivity and residuals under specified assumptions | Joint core/curvature fits, station elevations, correlated clock errors, bias and resolution on independent showers |
| Population · synthetic | Behavior under specified sky and toy selection | Absolute flux inference, composition-sensitive efficiency and detector simulation |
| Catalogue · existing statistical tools | Reproducible statistics under the stated cuts and null | Experimental claims, data permissions, sidereal uptime, systematics and trials beyond the stated scan family |

## Missing interactions

CRPropa 3 describes pair production, photopion processes, photodisintegration on the CMB and extragalactic background light, and cosmological evolution. Implementing these requires the photon field and its epoch dependence, interaction or loss lengths by energy and species, nuclear channels, secondary bookkeeping, and a cosmological distance convention. There is no validated table set here. Both transport modes conserve energy. A magnetic-only long path is an idealized comparison and cannot establish a source horizon or composition at Earth. Neutral primaries are unsupported.

## Model provenance and software

All new event plots and benchmark tables use synthetic inputs. No facility endorses this independent project. The baseline empirical teaching constants remain visible in [model.mjs](../src/particle/model.mjs). No coefficients were fitted to private Yakutsk records. The inclined comparison parameterizes early/late attenuation and a simplified pair of muon trajectories. The cameras use Canvas views with exaggerated scales. Source and Earth approach artwork is illustrative. The advanced path remains an independent numerical experiment. Classic mode retains its original independent local incidence controls.

A local experiment snapshot can contain typed coordinates, model weights and custom layout text. Use JSON with care. Share links exclude free-form lists and reject custom-list runs. The separate real CSV interface never passes records to this serializer. Main-canvas SVG packages a raster layer. Comparison bar charts are native SVG. Printed or HTML reports summarize a workspace, not a certified scientific analysis.

## Baseline audit and next checks

The published page at the baseline matched the repository HTML. Headless measurements gave document heights of 5173 px at 1366×768 and 8124 px at 360×800. The initial phone viewport did not contain the drawing. Small dense labels, independent entry geometry and a single long navigation surface made it difficult to link cause and effect. The new first view prioritizes the scene, with controls beside or below it. The original long page stays available for compatibility. [Before](screenshots/before-1366.png) · [After](screenshots/journey-1366.png).

Next comparisons should use public, licensed detector fixtures, a divergence-free field benchmark, independent CORSIKA showers, and a preregistered exposure and holdout procedure. Verify screen readers, Safari and Firefox separately.
