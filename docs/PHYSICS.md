# From a source to an arrival

This is an independent simulation of positively charged, ultra-relativistic nuclei. Coordinates are degrees. Energy E is the total energy of a nucleus in EeV (10¹⁸ eV), A counts nucleons, Z is the charge in units of e. A × 0.931494 GeV is a rest-energy scale, ignoring binding and isotope differences. Custom A and Z do not certify a stable isotope. A photon or neutrino has no trajectory in this solver.

## Magnetic scales

Rigidity is pc/(Ze) ≈ E/(Ze). The quoted perpendicular radius r = p/(ZeB) ≈ 1.081 E/(Z B) Mpc uses B in nG. For pitch angle α the circular component has radius r sin α and the parallel component advances along B. A zero field gives infinite radius. One μG is 1000 nG. Constants are c = 299792458 m/s, 1 Mpc = 3.0856775814913673 × 10²² m and one Julian year = 31557600 s.

### Basic mode

[Small-angle model](../src/particle/model.mjs). Each of the source and Milky Way environments occupies min(8 kpc, D/4) of a source distance D. Their coherence length is 50 pc. The intergalactic field fills the remainder. For each region i the variance per transverse component is

$$V_i= L_i \min(L_i,\ell_i)/(3r_i^2), \qquad \sigma_{\rm raw}=\sqrt{2\sum_i V_i}.$$

A fixed isotropic field has mean-square component B²/3. Independent cells add variances. Gaussian increments share each region's variance across up to 160 numerical segments. The 0.35 rad threshold is a conservative teaching guard on the *unconditioned* RMS, not a sharp physical boundary. A strong field or low rigidity can invalidate the sky prediction.

Subtracting s x(D)/D and s y(D)/D from the transverse displacement chooses an initial slope that reaches the observer in this linear model. The sky direction is opposite to the final velocity. We subtract the final east and north slopes from the source unit vector in its tangent basis, then normalize. The plotted distance is longitudinal. Transverse displacement is magnified independently. The final 10% of the Galactic segment is a separate viewing interval with no heliosphere model.

### Numerical mode

[Static-field solver](../src/observatory/transport.mjs). Use right-handed equatorial Cartesian axes X (RA 0°), Y (RA 90°), Z (north pole). With path coordinate s and unit velocity u, du/ds = (Ze/p) u × B. The relativistic magnetic Boris step drifts half a step, samples the field there, rotates, then drifts the remaining half.

$$\mathbf t=\frac{Ze\,\Delta s}{2p}\mathbf B,\quad \mathbf u'=\mathbf u+\mathbf u\times\mathbf t,\quad
\mathbf u_{n+1}=\mathbf u+\mathbf u'\times\frac{2\mathbf t}{1+\mathbf t\cdot\mathbf t}.$$

The norm is conserved up to floating-point error without renormalization. The solver limits a step to 0.04 times the radius at the upper field bound and, for cell fields, an eighth of a cell. It rejects jobs over 150000 steps. Seeded cubic cells are static and discontinuous. They are a sensitivity test, with no divergence-free constraint or turbulence spectrum. Second-order convergence in a smooth uniform field does not imply the same order across jumps.

Forward propagation starts at a source with velocity opposite its sky vector. Backtracking starts at Earth with outward sky vector and opposite charge. The origin is local to each calculation. The centres of a randomly shifted cell grid must coincide for a physical reversal. Neither mode forces an endpoint onto Earth. The air-shower pipeline uses the conditional mode or a separately supplied arrival. It never uses a missed numerical path.

## Time

The ideal flight time is L/c, with L the sum of polyline lengths in basic mode and the integrated arc length in Boris mode. The reported delay is (L − chord)/c between these same endpoints. The simulator does not infer a source emission epoch from detector UTC. Playback uses equal instructional time per stage and changes spatial scale. There is no physical time conversion between playback seconds and detector time.

[Atmosphere](INCLINED-SHOWERS.md) · [Observing geometry](SKY-EXPOSURE.md) · [Missing loss processes](LIMITATIONS.md) · [Verification](VALIDATION.md)
