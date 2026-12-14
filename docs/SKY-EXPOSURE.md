# Sky exposure and observing coordinates

## From the clock to the local sky

Longitude is positive east of Greenwich. Geodetic latitude is φ. Azimuth A starts north and grows eastward. Zenith angle θ is measured from the upward vertical. An arrival points **towards** the sky. Local particle velocity has the opposite sign.

The [geometry module](../src/observatory/geometry.mjs) uses UTC as an approximation to UT1, D days from 2000-01-01 12:00 UTC and T = D/36525. GMST in degrees is 280.46061837 + 360.98564736629 D + 0.000387933 T² − T³/38710000, wrapped at 360°. LST = GMST + longitude. The hour angle H = LST − RA is displayed on [−180°,180°). For mean equator and equinox of date,

$$e=-\cos\delta\sin H,\quad n=\cos\varphi\sin\delta-\sin\varphi\cos\delta\cos H,\quad u=\sin\varphi\sin\delta+\cos\varphi\cos\delta\cos H.$$

θ = atan2(√(e²+n²),u), A = atan2(e,n), altitude = 90° − θ. At the zenith, A is undefined. For local inputs, e = sin θ sin A, n = sin θ cos A and u = cos θ. Recover sin δ = sin φ u + cos φ n, H = atan2(−e, cos φ u − sin φ n) and RA = LST − H.

The new Galactic layer applies IAU 1976 precession to or from J2000 before or after the legacy rotation. It neglects the tiny FK5–ICRS bias. The legacy catalogue keeps its ICRS convention. Site altitude sets the atmospheric endpoint. Pure geometrical visibility at infinity does not use a refracted or terrain horizon.

## Footprint and duration

The spherical cap has solid angle Ω(r) = 2π(1 − cos r). Divide by 4π for the sky fraction and multiply by (180/π)² for deg². The daily band extends from max(−90°,φ − θmax) to min(90°,φ + θmax). Its area is 2π(sin δmax − sin δmin). For the inclined annulus also remove declinations where the *largest* daily zenith angle 180° − |φ + δ| never exceeds the inner cut. Subtracting entire daily bands would incorrectly exclude directions that cross both cuts.

For an outer cut c let a = sin φ sin δ and b = cos φ cos δ. The half-width H₀ in radians is arccos(clamp((cos c − a)/b,−1,1)). For b = 0 test the constant altitude directly. Accessible sidereal hours = 24 H₀/π. Subtract the inner interval for 60° < θ ≤ 80°. Intervals start at the supplied UTC, expressed as elapsed *sidereal* hours. One sidereal day is about 86164 SI seconds. The highest altitude is 90° − |φ − δ|.

## Exposure and units

The dimensionless geometric weight is the Sommers function divided by π,

$$w(\delta)=\frac{b\sin H_0+a H_0}{\pi}=\left\langle \cos\theta\,\mathbb 1_{\rm cut}\right\rangle.$$

The window layer integrates this projected cosine analytically over the actual intersections with the requested interval and divides by its duration. It assumes uninterrupted operation. For a full day, integrating w over solid angle gives π(sin² θmax − sin² θmin). Multiply by physical area A in km² to obtain the **ideal aperture** in km² sr. The directional projected area inside acceptance is A cos θ. Experimental directional exposure requires ∫ Aactive(t) cos θ ε(E,θ,Azi,t) dt in km² yr. Integrating over directions gives km² sr yr. No such calibrated integral is reported.

## Reading the map

The display samples 12288 HEALPix RING pixel centres at Nside 32. Hammer and Mollweide preserve area. The orthographic globe shows one hemisphere. Longitude grows left. Colors add for the three arrays, so mixed brightness is qualitative. The ring and boundaries use continuous coordinates. The blind layer means outside all daily bands. Shared layers require at least two arrays.

The selected cap uses 4096 deterministic points uniform in cos r with golden-angle azimuth, independent of display pixels. Bit masks count intersections of all pairs and the triple. A shared daily pixel may be observed at different times. The simultaneous interval is an intersection of actual hour ranges for the centre. Small slivers can fall below the numerical resolution. [Control values](VALIDATION.md)
