# Experiment parameters

The saved state includes inactive alternatives. For a preset nucleus the A and Z fields are ignored. Height h in reconstruction is independent of site altitude. The timeline and camera change the view, not the physics.

| Key | Input | Default | Range or options | Meaning and effect |
|---|---|---|---|---|
| nucleus | Primary nucleus | proton | Proton · p · Helium · He · Carbon · C · Nitrogen · N · Oxygen · O · Silicon · Si · Iron · Fe · Custom A, Z | Charge Z sets the rigidity. Mass number A affects shower development. |
| a | A | 56 | 1 … 300 | Nucleon count, A ≥ Z. |
| z | Z | 26 | 1 … 118 | Charge in units of e. Only positive ions. |
| energy | Energy · EeV | 50 | 1 … 1000 | Total nuclear energy. Higher energy reduces bending and increases model signals. |
| distance | Source distance · Mpc | 45 | 0.01 … 500 | Longer paths accumulate more magnetic scattering. |
| sourceRa | RA · ° | 125 | 0 … 360 | Source right ascension, eastwards. |
| sourceDec | Dec · ° | 45 | -90 … 90 | Source declination controls daily visibility. |
| site | Observatory | yakutsk | Yakutsk · Pierre Auger · Telescope Array | Site coordinates set the local sky and surface layout. |
| seed | Random seed | 42 | 0 … 4294967295 | Integer for reproducible random sequences. |
| extraField | IGM · nG | 1 | 0 … 100 | RMS intergalactic field. Zero removes scattering. |
| galacticField | Milky Way · μG | 2 | 0 … 20 | RMS field over the last 8 kpc or less. |
| coherence | Coherence · Mpc | 0.5 | 0.001 … 10 | Size of an independent intergalactic domain. Larger domains increase deflection. |
| threshold | Signal threshold · counts | 3 | 1 … 10000 | Model station count required to trigger. |
| angle | Zenith · ° | 28 | 0 … 80 | Angle from the local vertical. Increases slant depth. |
| az | Azimuth · ° | 90 | 0 … 360 | Arrival bearing measured east from north. |
| lite | Rendering | no | Full · Lightweight | Lower the texture resolution for slower devices. |
| utc | Date and time · UTC | 2025-01-01T17:00 | 1900–2100 UTC | UTC determines the local sidereal angle. No refraction. |
| ra | RA · ° | 125 | 0 … 360 | Equatorial arrival longitude of date. |
| dec | Dec · ° | 30 | -90 … 90 | Equatorial arrival latitude of date. |
| frame | Direction input | source | Source → arrival · Celestial arrival · Local shower | Fix only one direction. Local and celestial coordinates transform with time. |
| sample | Auger selection | vertical | 0° ≤ θ ≤ 60° · 60° < θ ≤ 80° · 0° ≤ θ ≤ 80° | 60° belongs to the lower bin only. No expansion at other arrays. |
| comparison | Comparison | coverage | A · Same geometry · B · Same source · C · Shared sky | A fixes local angles. B resamples the same source. C compares one direction. |
| pace | UTC min / s | 15 | 1 … 240 | Accelerated clock, minutes per real second. |
| journeyMethod | Journey fit | all | Compare all four · Plane · LS · Plane · WLS (χ²) · Sphere · Gauss–Newton · Sphere · grid search | Use the same station times for all fits. |
| sourceView | Source experiment | hillas | Hillas criterion · Source spectrum | Switch between confinement and emission. |
| injectionIndex | Spectral index γ | 2 | 0 … 5 | Both spectra have the same low-energy power-law index. |
| injectionCutoff | Cutoff Ecut · EeV | 100 | 0.1 … 1000 | Characteristic energy of the exponential suppression. |
| injectionMin | E min · EeV | 1 | 0.1 … 1000 | Lower bound of the normalization and plotted range. |
| injectionMax | E max · EeV | 1000 | 0.1 … 1000 | Upper bound of the normalization and plotted range. |
| astroSource | Object | m82 | M82 · Centaurus A · M87 · NGC 253 · Crab · J0534+2200 · Vela · J0835−4510 · Geminga · J0633+1746 · Hypothetical source | Published coordinates and distance, or a hypothetical object. |
| customSourceRa | RA J2000 · ° | 125 | 0 … 360 | Right ascension of the hypothetical source. |
| customSourceDec | Dec J2000 · ° | 45 | -90 … 90 | Declination of the hypothetical source. |
| customSourceKpc | Distance · kpc | 1000 | 0.000001 … 500000 | Distance used when transferring the source to the flight. |
| hillasField | Field B · μG | 100 | 0.000001 … 1000000000000000 | Characteristic field perpendicular to the orbit. |
| hillasRadius | Region size R · kpc | 1 | 1e-16 … 1000 | Characteristic size of the acceleration zone. |
| hillasCharge | Charge Z | 1 | 1 … 118 | Nuclear charge in elementary charges. |
| hillasBeta | Process speed β = v/c | 0.1 | 0.0001 … 1 | Here β describes the accelerator, such as a shock. |
| hillasEnergy | Test energy · EeV | 50 | 0.000001 … 1000 | Compare this energy with the confinement and acceleration scales. |
| trace | Mode | basic | Basic · conditional · Boris · forward · Boris · backtrack | Basic targets Earth. Forward and back integrate a free initial-value problem. |
| hostField | Source galaxy · μG | 0 | 0 … 20 | Basic RMS over the first 8 kpc or less. Zero disables it. |
| bx | Bₓ · nG | 0 | -100 … 100 | Static field toward RA 0°, Dec 0°. |
| by | Bᵧ · nG | 0 | -100 … 100 | Static field toward RA 90°, Dec 0°. |
| bz | B𝓏 · nG | 1 | -100 … 100 | Static field toward the north celestial pole. |
| turb | Cell field · nG | 0 | 0 … 100 | Random fixed-amplitude addition in cubic domains, a schematic field. |
| step | Max step · Mpc | 0.01 | 0.00001 … 10 | Upper step bound. Limited to 0.04 gyroradii and 1/8 random cell. |
| plane | Display axes | xy | XY · XZ · YZ | Basic uses longitudinal and transverse axes. Boris uses equatorial Cartesian axes. |
| layout | Array layout | square | Square 7×7 · Triangular 7×7 · Hexagonal · 40 · Triangular · 77 · Yakutsk · Pierre Auger · Telescope Array · Place stations | Generated positions in the horizontal plane. Named sites use approximate footprints. |
| stations | East North · m | -500 -500;500 -500;0 500;0 0 | Local text | Click to add or remove a station or enter x y pairs. Up to 250, ±50 km. Not included in links. |
| front | Injected front | sphere | Spherical · Planar | Origin of generated timestamps. Both models use a common core and a free clock offset. |
| method | Estimator | sphere | Plane · LS · Plane · WLS · Plane · min χ² · Spherical fit · Spherical grid search | Plane LS, inverse variance WLS (equivalent χ²), or spherical fixed-height fit with profiled offset. |
| height | Height h · km | 20 | 1 … 200 | Fixed vertical height of curvature centre. Larger h approaches a plane. |
| coreX | x₀ · m | 0 | -10000 … 10000 | East coordinate of axis at ground. |
| coreY | y₀ · m | 0 | -10000 … 10000 | North coordinate of axis at ground. |
| pitch | Pitch · m | 500 | 10 … 3000 | Spacing for regular test grids. A longer baseline improves timing leverage. |
| count | Station limit | 1660 | 3 … 1660 | Use this many nearest to the origin, up to the available layout. |
| dead | Offline · % | 0 | 0 … 100 | Independent failure probability per station. |
| minimum | Multiplicity | 4 | 3 … 1660 | Minimum usable timestamps for a fit. |
| width | Signal scale · m | 1000 | 10 … 10000 | Perpendicular distance for half signal in the exercise. |
| guessZ | Guess θ · ° | 20 | 0 … 90 | Manual reconstruction from station times. |
| guessA | Guess Az · ° | 80 | 0 … 360 | Manual arrival bearing east of north. |
| radius | ROI radius · ° | 16 | 1 … 90 | Spherical cap for integration. Independent of display pixels. |
| projection | Projection | moll | Mollweide · Hammer · Celestial globe | Equal area map or orthographic hemisphere. Drag to rotate. |
| coords | Map frame | eq | Equatorial · Galactic | Rotate the display only. RA and Dec stay equatorial. |
| layer | Layer | now | Instantaneous · Daily coverage · Sommers · ⟨cos θ⟩ · Time window · ⟨cos θ⟩ · Shared now · Shared daily · Unobservable daily | Colors mix where arrays overlap. Weights include area projection once. |
| duration | Window · sidereal h | 6 | 0.1 … 24 | Time from UTC start for the window layer, uniform uptime. |
| horizon | Horizon & cuts | yes | Show · Hide | Thin lines show current horizons. Thick lines show zenith boundaries. |
| center | Central meridian · ° | 145 | 0 … 360 | Central longitude in the selected display frame. |
| tilt | Globe latitude · ° | 15 | -90 … 90 | Rotate globe north and south. |
| showerView | View | ground | Footprint · Cascade | Projected station signals or cascade cross-section. |
| bEast | B east · μT | 0 | -80 … 80 | Optional uniform eastward field for a signed pair of muon tracks. Zero disables it. |
| muP | Muon p · GeV/c | 100 | 10 … 1000 | Assumed momentum for a small-angle bending estimate. Higher p means less bending. |
| size | Primaries per site | 1000 | 1 · 10 · 100 · 288 · 523 · 811 · 1000 · 10000 · 100000 | Independent primary draws per array, before selection. |
| skyModel | Arrival population | iso | Isotropic · Dipole · Point source · Three sources · Gaussian spread · Fisher · Galactic band · Local source list | Incident celestial flux, before any exposure. |
| sources | RA Dec · ° | 125 30; 85 12 | Local text | One equal-weight pair per line or separated by semicolons. Omitted from links. |
| spread | Width · ° | 10 | 0.1 … 90 | Tangent-plane σ, Fisher κ = 1/σ² (radians), or Galactic half-width. |
| dipole | Dipole d | 0.3 | 0 … 1 | Density proportional to 1 + d cos ψ about the chosen axis. |
| spectrum | Energy law | mono | Fixed energy · Power law · Broken power law · Energy list | Power laws are truncated to 1–1000 EeV. |
| energies | E · EeV | 4; 10; 50 | Local text | Equal weight energies, 1–1000 EeV. One per line or use semicolons. |
| index | γ₁ | 2.7 | 1.1 … 6 | dN/dE ∝ E⁻ᵞ. Higher values favour lower energies. |
| index2 | γ₂ | 4 | 1.1 … 6 | Index above the continuous break. |
| knee | Break · EeV | 50 | 2 … 999 | Energy where the power index changes. |
| mix | Composition | mixed | p · He · Fe · Equal mixture · Custom weights | Mass labels only. The ideal timing response is mass independent. |
| fractions | p He Fe | 1 1 1 | Local text | Three non-negative weights with positive sum. |
| compare | Comparison | flux | Same fluence · Equal sample sizes | Equalize final counts by truncating independent IID streams, or apply identical time-integrated flux to each site. |
| fluence | Fluence · km⁻² | 1 | 0.001 … 10000 | All-sky incident intensity integrated over solid angle and observation period. Scales model expectations. |
| energyMin | E min · EeV | 4 | 1 … 1000 | Lower cut on generated energy, inclusive. |
| triggerEnergy | Trigger E · EeV | 5 | 1 … 1000 | Toy threshold on reconstructed energy after projected area acceptance. |
| noise | Time σ · ns | 10 | 0 … 2000 | Independent Gaussian station time uncertainty. |
| energyNoise | σ ln E | 0.15 | 0 … 1 | Lognormal energy resolution with mean-preserving correction. |
| lesson | Experiment | 1 | 1. Why does iron bend more than a proton? · 2. Why can Auger see more sky? · 3. Can Yakutsk see the Galactic centre? · 4. What changes at 75°? · 5. What if stations fail? · 6. What does timing noise do? · 7. Can 288 events reveal a harmonic? · 8. Plane or sphere? · 9. When do two arrays overlap? · 10. Which layout is more accurate? | Choose a fixed benchmark. The seed can be changed. |

Playback speeds are 0.25, 0.5, 1, 2, 4 and 8 times the illustrative rate. Drag or use arrow keys for the globe. The catalogue subset uses all rows or a seeded 80/20 split before cuts. Its integer seed spans 0…4294967295. See the [data schema](DATA-SCHEMA.md).
