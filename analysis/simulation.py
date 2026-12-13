"""Batched event-level Monte Carlo with explicit RNG seeds."""
import numpy as np
from scipy.stats import norm

from .harmonics import ellipse_radius, power, required_events
from .data import histogram

SIZES = [100, 288, 523, 811, 1000, 2000, 5000, 10000, 30000]
ALPHAS = [.05, .01, .001]
AMPLITUDES = np.arange(7) * .05
POWER_TARGETS = [.5, .8, .9, .95]
SCENARIOS = ["baseline", "exposure", "season", "cut", "energy", "direction", "small", "tail", "combined"]


def draw_angles(rng, amplitude, shape):
    """Draw from [1 + A cos(alpha)]/(2 pi) by rejection."""
    angles = rng.uniform(0, 2 * np.pi, shape)
    if np.any(amplitude):
        rejected = rng.uniform(size=shape) * (1 + amplitude) >= 1 + amplitude * np.cos(angles)
        while rejected.any():
            candidates = rng.uniform(0, 2 * np.pi, rejected.sum())
            angles[rejected] = candidates
            local_amp = amplitude[rejected] if np.ndim(amplitude) else amplitude
            rejected[rejected] = rng.uniform(size=len(candidates)) * (1 + local_amp) >= 1 + local_amp * np.cos(candidates)
    return angles


def wilson(hits, n):
    critical = norm.ppf(.975)
    p = hits / n
    adjustment = critical**2 / n
    center = (p + adjustment / 2) / (1 + adjustment)
    half = critical * np.sqrt(p * (1 - p) / n + adjustment / (4 * n)) / (1 + adjustment)
    return [float(max(0, center - half)), float(min(1, center + half))]


def simulate(n=288, amplitude=.2, phase=22., trials=100_000, seed=20261212, levels=ALPHAS, coverage=True):
    """Simulate both null and signal and measure interval coverage under the signal."""
    if n < 1 or trials < 1 or not 0 <= amplitude <= 1 or not all(0 < level < 1 for level in levels):
        raise ValueError("Invalid ensemble settings")
    roots = np.random.SeedSequence(seed).spawn(2)
    null_rng, signal_rng = (np.random.default_rng(s) for s in roots)
    null_r, signal_r, phase_errors = (np.empty(trials) for _ in range(3))
    radius_hits = projection_hits = upper_hits = 0
    recovered = np.zeros(2)
    chunk = max(1, min(2048, 350_000 // n))
    for start in range(0, trials, chunk):
        span = slice(start, min(start + chunk, trials))
        shape = (span.stop - span.start, n)
        unif = draw_angles(null_rng, 0, shape)
        null_r[span] = 2 * np.hypot(np.cos(unif).mean(axis=1), np.sin(unif).mean(axis=1))
        angles = draw_angles(signal_rng, amplitude, shape)
        x, y = 2 * np.cos(angles), 2 * np.sin(angles)
        a, b = x.mean(axis=1), y.mean(axis=1)
        recovered += (a.sum(), b.sum())
        r = np.hypot(a, b)
        signal_r[span] = r
        phase_errors[span] = np.degrees(np.arctan2(b, a))
        if coverage:
            denom = max(n - 1, 1)
            var_a = ((x - a[:, None]) ** 2).sum(axis=1) / denom
            var_b = ((y - b[:, None]) ** 2).sum(axis=1) / denom
            cov = ((x - a[:, None]) * (y - b[:, None])).sum(axis=1) / denom
            radius = ellipse_radius(n, var_a, var_b, cov)
            radius_hits += np.count_nonzero(np.hypot(a - amplitude, b) <= radius)
            projection_hits += np.count_nonzero(np.abs(r - amplitude) <= radius)
            upper_hits += np.count_nonzero(r + radius >= amplitude)
    z_null = n * null_r**2 / 4
    z_signal = n * signal_r**2 / 4
    by_alpha = []
    for alpha in levels:
        hits = np.count_nonzero(z_signal > -np.log(alpha))
        false_hits = np.count_nonzero(z_null > -np.log(alpha))
        by_alpha.append(dict(alpha=alpha, power=hits / trials, powerCI=wilson(hits, trials),
                             falseAlarm=false_hits / trials, falseAlarmCI=wilson(false_hits, trials),
                             analyticPower=float(power(n, amplitude, alpha))))
    edges = np.linspace(0, min(2, 6.5 / np.sqrt(n)), 25)
    vector_coverage = dict(coverage=radius_hits / trials, interval=wilson(radius_hits, trials)) if coverage else None
    return dict(n=n, amplitude=amplitude, phase=phase, trials=trials, seed=seed, levels=by_alpha,
                bias=float(signal_r.mean() - amplitude),
                biasSE=float(signal_r.std(ddof=1) / np.sqrt(trials)) if trials > 1 else None,
                phaseRMS=float(np.sqrt((phase_errors**2).mean())) if amplitude else None,
                recoveredPhase=float((phase + np.degrees(np.arctan2(recovered[1], recovered[0]))) % 360) if amplitude else None,
                coverage=vector_coverage, amplitudeCoverage=projection_hits / trials if coverage else None,
                upperCoverage=upper_hits / trials if coverage else None,
                nullDistribution=histogram(null_r, edges),
                analyticBins=(-np.diff(np.exp(-n * edges**2 / 4))).tolist())


def sensitivity_grid():
    return [dict(n=n, amplitude=float(amplitude), alpha=alpha, power=float(power(n, amplitude, alpha)))
            for n in SIZES for amplitude in AMPLITUDES for alpha in ALPHAS]


def event_requirements(amplitude, alpha):
    return [{"power": target, "n": required_events(amplitude, alpha, target)} for target in POWER_TARGETS]


def model_systematics(n=1200, trials=1000, seed=20261212, amplitude=0., phase=22., threshold=4.,
                      acceptance=.18, season=.5, relative_cut=.15, energy_error=.15,
                      direction_error=8., tail=3):
    """Model raw samples with common nuisance draws across all scenarios."""
    rng = np.random.default_rng(seed)
    sums = {name: [] for name in SCENARIOS}
    phase_rad = np.deg2rad(phase)
    months = np.arange(12) * np.pi / 6
    month_weights = (1 + season * np.cos(months)) / 12
    for start in range(0, trials, 128):
        shape = (min(128, trials - start), n)
        energy = 2 * (1 - rng.uniform(size=shape) * (1 - 100**-1.7)) ** (-1 / 1.7)
        ra = phase_rad + draw_angles(rng, amplitude * np.where(energy > 8, 1, .35), shape)
        measured = energy * np.exp(rng.normal(0, energy_error, shape))
        blurred = ra + rng.normal(0, np.deg2rad(direction_error), shape)
        month_phase = rng.choice(months, p=month_weights, size=shape)
        keep_season = 1.25 * rng.uniform(size=shape) <= 1 + .25 * np.cos(ra - month_phase)
        keep_ra = (1 + acceptance) * rng.uniform(size=shape) <= 1 + acceptance * np.cos(ra)
        keep = energy > threshold
        flags = [keep, keep & keep_ra, keep & keep_season, energy > threshold * (1 + relative_cut),
                 measured > threshold, keep, keep & (np.arange(n) % 3 == 0), keep,
                 (measured > threshold * (1 + relative_cut)) & keep_season & keep_ra]
        for name, flag in zip(SCENARIOS, flags):
            angle = blurred if name in {"direction", "combined"} else ra
            add = tail if name in {"tail", "combined"} else 0
            c = (np.cos(angle) * flag).sum(axis=1) + add * np.cos(phase_rad + np.pi / 2)
            s = (np.sin(angle) * flag).sum(axis=1) + add * np.sin(phase_rad + np.pi / 2)
            sums[name].append(np.column_stack((flag.sum(axis=1) + add, c, s)))
    result = []
    for name in SCENARIOS:
        nsel, c, s = np.concatenate(sums[name]).T
        valid = nsel > 0
        count = int(valid.sum())
        row = dict(id=name, meanN=float(nsel.mean()), valid=count)
        if count:
            a = 2 * c[valid] / nsel[valid]
            b = 2 * s[valid] / nsel[valid]
            r = np.hypot(a, b)
            hits = int(np.count_nonzero(nsel[valid] * r**2 / 4 > -np.log(.05)))
            row.update(meanA=float(a.mean()), meanB=float(b.mean()), meanR=float(r.mean()), sdR=float(r.std()),
                       phase=float(np.degrees(np.arctan2(b.mean(), a.mean())) % 360),
                       detection=hits / count, detectionCI=wilson(hits, count))
        else:
            row.update({name: None for name in ("meanA", "meanB", "meanR", "sdR", "phase", "detection", "detectionCI")})
        result.append(row)
    return result
