# Inclined showers at the surface

The comparison uses identical energy, mass, seed and altitude at 0°, 30°, 45°, 60°, 70°, 75° and 80°. Only Auger has inclined selection. The lower bin contains 60°, the upper one excludes it. The comparison can display a hypothetical shower outside a site's cut, with zero accepted triggers. It does not extrapolate an efficiency.

## Atmospheric column

For ground radius r = 6371 km + altitude, distance s measured outward and direction θ,

$$h(s)=\sqrt{r^2+2rs\cos\theta+s^2}-6371,\quad X=10^5\int_0^{s_{top}}\rho(h(s))\,ds.$$

The positive intersection with h = 112.8292 km gives the path length. Density is the negative derivative of the five-layer Linsley overburden in the CORSIKA guide. Below 100 km, ρ = b exp(−h/c)/(10⁵ c) in g cm⁻³ for c expressed in km. The layer boundaries are 4, 10, 40 and 100 km. Above 100 km use 10⁻⁹ g cm⁻³ to the top. Midpoint steps are at most 160 m. The code accumulates depth from the top down. Replacing this by a secant fails near the horizon.

## Illustrative profile and signals

The existing generator samples X₁ exponentially and chooses a fluctuating Xmax. Their parameterizations and the station normalizations are inherited teaching choices, without an experimental calibration. For q = (X − X₁)/(Xmax − X₁) > 0 the normalized Gaisser–Hillas shape is

$$N(X)/N_{max}=\exp\{(X_{max}-X_1)(\ln q+1-q)/72\}.$$

All depths including the scale 72 are in g cm⁻². X₁ plays the role of the onset parameter in this exercise. Xmax can be below ground. The same draw leaves Xmax unchanged as θ varies while the altitude where it is reached changes.

For station displacement (east,north) rotate by azimuth to along-arrival coordinate u and cross-axis v. The shower-plane distance is √((u cos θ)²+v²). A circular contour becomes an ellipse of axis ratio 1/cos θ. This projection does **not** enter the spherical depth integral. An early/late EM correction uses the first-order local column difference −10⁵ ρground u sin θ with u in km. The independent muon proxy attenuates more slowly than the EM profile at large depth. The means are summed over the synthetic layout. The single-shower counts use Poisson draws and a normal approximation above 45 expected counts.

The optional uniform east field splits two ideal muon lobes of equal weight. For momentum p in GeV/c and path L in m from the maximum, the small-bending scale is 0.299792458 B[T] L²/(2p) m, projected onto the shower plane for each sign. Only use it when 0.299792458 |B| L/p ≪ 1. There is no realistic energy spectrum, magnetic map, decay transport or atmospheric fluctuation model.

Auger's published inclined analysis fits a normalized muon-density pattern depending on direction and uses detector-specific likelihoods and calibration. The timing exercise here fits direction only. Its spherical solution is not an implementation of the Auger N₁₉ or Rμ analysis. See [the reconstruction paper](https://arxiv.org/abs/1407.3214) and [the muon measurement](https://arxiv.org/abs/1408.1421).
