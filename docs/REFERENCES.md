# References and methods

- Pierre Auger Open Data, analysis notebooks. Source for the structure of the original catalogue analysis, maps and Rayleigh exercise. [Open Data Analysis](https://opendata.auger.org/analysis.php)
- Pierre Auger Collaboration (2017), “Observation of a Large-scale Anisotropy in the Arrival Directions of Cosmic Rays above 8 × 10¹⁸ eV”, Science 357, 1266–1270. The project's unweighted harmonic is the equal-weight version of its sums. The article's weights and 3D dipole require detector-specific exposure information. [arXiv:1709.07321](https://arxiv.org/abs/1709.07321)
- O. Deligny and F. Salamida (2013), “Searches for Large-Scale Anisotropies of Cosmic Rays: Harmonic Analysis and Shuffling Technique”. Establishes how RA exposure and shuffling affect inference. Independent isotropic RA draws on fixed cuts in this project correspond to its uniform-exposure null model. [arXiv:1305.5401](https://arxiv.org/abs/1305.5401)
- R. Bonino et al. (2011), “The East-West method: an exposure-independent method to search for large scale anisotropies of cosmic rays”. Provides the basis for using directional differences to suppress common exposure variations, with local directions and justified symmetry. [arXiv:1106.2651](https://arxiv.org/abs/1106.2651)
- A. A. Ivanov (2009), “Exploring arrival directions of UHECRs with the Yakutsk array”. Yakutsk context, energy cuts and relative exposure in sky regions. Its source correlation search does not validate RA exposure for the present catalogue. [arXiv:0903.0532](https://arxiv.org/abs/0903.0532)
- A. V. Glushkov, L. T. Ksenofontov, K. G. Lebedev and A. V. Saburov (2024), “Estimation of the composition of ultra-high energy cosmic rays using the muon correlation method based on Yakutsk EAS array data”. Informs the discussion of class codes and detector-dependent mass inference. [arXiv:2409.10880](https://arxiv.org/abs/2409.10880)
- P. Sommers (2001), “Cosmic ray anisotropy analysis with a full-sky observatory”, Astroparticle Physics 14, 271–286. Equation 3 is the baseline time-averaged declination exposure used by Sky Explorer. [arXiv:astro-ph/0004016](https://arxiv.org/abs/astro-ph/0004016)
- W. Hoeffding (1963), “Probability inequalities for sums of bounded random variables”, JASA 58, 13–30. Bounded-variable fallback for the two harmonic means in small samples. [DOI](https://doi.org/10.1080/01621459.1963.10500830)
- E. B. Wilson (1927), “Probable inference, the law of succession, and statistical inference”, JASA 22, 209–212. Score intervals for simulated rejection fractions. [DOI](https://doi.org/10.1080/01621459.1927.10502953)
- G. J. Feldman and R. D. Cousins (1998), “A Unified Approach to the Classical Statistical Analysis of Small Signals”, Physical Review D 57, 3873–3889. Confidence-interval and upper-limit coverage motivation for bounded signals. This application uses a simultaneous coefficient region with an amplitude projection. [arXiv:physics/9711021](https://arxiv.org/abs/physics/9711021)

## Observatory Lab sources and use

| Source | What was used |
|---|---|
| [The Pierre Auger Cosmic Ray Observatory](https://arxiv.org/abs/1502.01323) | Historical surface array, altitude range, pitch and energy-dependent efficiency discussion |
| [Reconstruction of inclined air showers](https://arxiv.org/abs/1407.3214) | Separate treatment above 60°, attenuation, geomagnetic effects and muon-density patterns |
| [Muons in inclined Auger showers](https://arxiv.org/abs/1408.1421) | Rμ and the paper-specific 62°–80° analysis, distinct from the broader geometric option |
| [Telescope Array surface detector](https://arxiv.org/abs/1201.4964) | Location, historical array and quoted near-full trigger efficiency above 10 EeV for θ below 45° |
| [CRPropa 3](https://arxiv.org/abs/1603.07142) | Scope of omitted photon backgrounds, nuclear channels and cosmological evolution |
| [CORSIKA 7 documentation](https://www.iap.kit.edu/corsika/70.php) and [user guide](https://www.iap.kit.edu/corsika/downloads/CORSIKA_GUIDE7.8050.pdf) | Standard atmospheric layers and longitudinal profile context. No CORSIKA code or generated showers are distributed. |
| T. K. Gaisser and A. M. Hillas, “Reliability of the method of constant intensity cuts for reconstructing the average development of vertical showers”, Proc. 15th ICRC, Plovdiv, 8 (1977), 353 | Functional form of the longitudinal profile |
| [HEALPix](https://arxiv.org/abs/astro-ph/0409513) | RING pixel geometry and equal-area normalization, with independent healpy controls |
| [Astropy Coordinates](https://docs.astropy.org/en/stable/coordinates/index.html) · [ERFA precession](https://github.com/liberfa/erfa/blob/master/src/prec76.c) | Local vacuum coordinates, independent FK5 control and IAU 1976 precession conventions |
| J. P. Boris, “Relativistic plasma simulation—optimization of a hybrid code”, 4th Conference on Numerical Simulation of Plasmas (1970) | Magnetic rotation step, implemented directly from its vector identities |

## Code and assets

The base revision 1849c9d has no repository-wide licence file. Publication here adds no general licence and does not change rights to existing work. Cite the source repository and commit. Request permission before redistribution where needed. Scientific papers and the Pierre Auger analysis materials are references. No new notebook code from an external experiment, CRPropa, CORSIKA or HEALPix implementation package is vendored. Python dependencies remain separately installed under their own terms. The earlier analysis attribution is retained above.

The local globe texture [Blue Marble Next Generation, May 2004](https://raw.githubusercontent.com/NASAWorldWind/WebWorldWind/develop/images/BMNG_world.topo.bathy.200405.3.2048x1024.jpg) is a NASA Earth Observatory data image distributed with WorldWind. Credit NASA Earth Observatory, Reto Stöckli, NASA GSFC. Only the data image is used. See [NASA media usage](https://www.nasa.gov/nasa-brand-center/images-and-media/). The original globe retains the public-domain Natural Earth mask credited in [Observatories](OBSERVATORIES.md). No institutional endorsement is implied.
