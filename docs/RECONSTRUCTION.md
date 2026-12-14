# Direction from arrival times

The local axes are x east, y north, z up. The shower **arrives from** sky vector s = (sin θ sin A, sin θ cos A, cos θ). The downward propagation vector n = −s enters the plane-front equation. At A = 90° an eastern station fires first. Times are ns and lengths m, so c = 0.299792458 m/ns.

## Models

Use a free time intercept for each event. For horizontal station i at (xᵢ,yᵢ) and known core (xᶜ,yᶜ),

$$t_i=t_0+[(x_i-x^c)n_x+(y_i-y^c)n_y]/c.$$

For a spherical wave put the effective centre at (x₀,y₀,h) with x₀ = xᶜ + h tan θ sin A and y₀ = yᶜ + h tan θ cos A. Its predicted time is

$$t_i=t_0+\sqrt{(x_i-x_0)^2+(y_i-y_0)^2+h^2}/c.$$

The ground core and the horizontal coordinates of the effective centre differ for a tilted shower. Default h = 20 km is a supplied vertical height. The generator and fit know h and the core. Releasing both centre and core without more information would be unidentifiable. The two definitions of the intercept differ, so compare residuals or directions, not intercepts.

## Estimation

1. Retain active stations crossing a user threshold. In this timing exercise use S = (E/EeV)/(1 + r⊥²/w²) in relative model units. Width w sets the half-signal radius. The station jitter is σ₀/√max(1,S). This deliberately simple law is independent of the air-shower counter model.
2. Eliminate t₀ by subtracting weighted means. Solve the 2 × 2 normal system for slopes. Equal weights give LS. With known independent variances, WLS and minimizing χ² = Σ(residualᵢ/σᵢ)² give the same estimator. The residual is measured time minus fitted time.
3. For the sphere use parameters (tan θ sin A,tan θ cos A). A damped Gauss–Newton step solves the centred Jacobian system, with a decrease test. The alternative grid refines around the best pair, searching up to 85°. It is approximate. No optimizer guarantees the global minimum.
4. Events with too few timestamps, collinear geometry, rank loss, unphysical horizontal velocity components or a failed iteration have no reported estimate. At θ = 0 azimuth is undefined. The angular error uses the vector chord, Δψ = 2 asin(‖s₁ − s₂‖/2).
5. The reported angular RMS propagates the inverse weighted information through the direction map. The squared radial and transverse contributions are scaled by 1/(1−r²) and 1 for the plane, or 1/(1+r²)² and 1/(1+r²) for spherical tangent radius r. It is local, conditional on known geometry and a correct noise law. No χ² is reported at zero noise. Degrees of freedom are N−3. An unweighted fit omits the weighted error estimate.

The experiment includes square and triangular 7×7 grids, the nearest 40 points on a triangular lattice, a 7×11 triangular layout, three approximate historical arrays and typed or clicked custom positions. The station limit takes the innermost positions. Error curves use 12 seeds and display successful counts. Grid-search curves use the faster spherical iteration and are labelled accordingly. The journey uses a separate plane fit to the original schematic station delays.
