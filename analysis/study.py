"""Selections, jackknife diagnostics and conditional scan calibration."""
import numpy as np

from .data import calendar_counts, energy_stats, histogram, selected
from .harmonics import estimate, from_sums, power

ENERGY_EDGES = [2, 4, 8, 16, 32]
THRESHOLDS = [2, 4, 6, 8, 10, 12, 16, 20, 32]
ZENITH_CUTS = [30, 40, 45, 50, 55, 60]
SCAN_FAMILIES = ("interval", "threshold", "zenith", "grid")


def study(frame, main_energy=8, zenith=60, edges=ENERGY_EDGES, thresholds=THRESHOLDS, injection=.2, alpha=.05):
    specs = [("main", "main", main_energy, np.inf, zenith),
             ("low", "reference", 4, 8, 60), ("high", "reference", 8, np.inf, 60)]
    specs.extend((f"interval-{i}", "interval", edge, high, zenith)
                 for i, (edge, high) in enumerate(zip(edges, [*edges[1:], np.inf])))
    specs.extend((f"threshold-{i}", "threshold", energy, np.inf, zenith) for i, energy in enumerate(thresholds))
    specs.extend((f"zenith-{j}", "zenith", main_energy, np.inf, cut) for j, cut in enumerate(ZENITH_CUTS))
    specs.extend((f"grid-{i}-{j}", "grid", energy, np.inf, cut)
                 for i, energy in enumerate(thresholds) for j, cut in enumerate(ZENITH_CUTS))
    masks = np.column_stack([selected(frame, low, high, cut) for _, _, low, high, cut in specs])
    sizes = masks.sum(axis=0)
    powers = power(sizes, injection, alpha)
    rows = []
    for i, (key, family, low, high, cut) in enumerate(specs):
        data = frame[masks[:, i]]
        rows.append(dict(id=key, family=family, lo=low, hi=high if np.isfinite(high) else None, zenith=cut,
                         **energy_stats(data), harmonic=estimate(data.ra), power=float(powers[i]) if len(data) else None))
    primary = frame[masks[:, 0]]
    first = rows[0]["harmonic"]
    results = dict(rows=rows, orders=[first, estimate(primary.ra, 2)],
                   rightAscension=histogram(primary.ra, list(range(0, 361, 20))),
                   temporal=temporal(primary), influence=influence(primary, first))
    return results, masks


def temporal(frame):
    counts = calendar_counts(frame)
    dated = frame[frame.date.notna()].copy()
    dated["year"] = dated.date.str[:4].astype(int) if len(dated) else []
    first = estimate(dated.ra)
    total_n = first["n"]
    full_c = (first["a"] or 0) * total_n / 2
    full_s = (first["b"] or 0) * total_n / 2
    n = c = s = 0
    by_year = []
    for year, group in dated.groupby("year", sort=True):
        angle = np.deg2rad(group.ra)
        yc, ys = np.cos(angle).sum(), np.sin(angle).sum()
        per_year = from_sums(len(group), yc, ys)
        n += len(group)
        c += yc
        s += ys
        by_year.append({"year": int(year), "n": len(group), "a": per_year["a"], "b": per_year["b"],
                        "cumulative": from_sums(n, c, s),
                        "omitted": from_sums(total_n - len(group), full_c - yc, full_s - ys)})
    periods = [{"start": int(period), "n": len(group), **energy_stats(group),
                "energy": histogram(group.energy, [0, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024])}
               for period, group in dated.groupby((dated.year // 10) * 10)]
    return dict(**counts, n=len(frame), byYear=by_year, full=first, periods=periods)


def influence(frame, first):
    n = first["n"]
    if n < 2:
        return dict(n=0, maxVectorShift=None, minAmplitude=None, maxAmplitude=None, distribution=None)
    angle = np.deg2rad(frame.ra)
    a = (first["a"] * n - 2 * np.cos(angle)) / (n - 1)
    b = (first["b"] * n - 2 * np.sin(angle)) / (n - 1)
    shifts = np.hypot(a - first["a"], b - first["b"])
    maximum = float(shifts.max())
    amplitude = np.hypot(a, b)
    return dict(n=n, maxVectorShift=maximum, minAmplitude=float(amplitude.min()), maxAmplitude=float(amplitude.max()),
                distribution=histogram(shifts, np.linspace(0, maximum or 1, 11)))


def scan_null(results, masks, trials=5000, seed=20261212):
    """Randomize RA while fixing the full membership matrix of all selections."""
    if trials < 1:
        raise ValueError("At least one null trial is required")
    mask = masks[masks.any(axis=1)]
    n = mask.sum(axis=0)
    z = np.array([row["harmonic"]["z"] if row["harmonic"]["z"] is not None else np.inf for row in results["rows"]])
    selected_groups = {
        family: np.array([i for i, row in enumerate(results["rows"]) if n[i] and
                          (row["family"] == family or family == "joint" and row["family"] in SCAN_FAMILIES)], dtype=int)
        for family in (*SCAN_FAMILIES, "joint")
    }
    maxima = {family: group[np.argmax(z[group])] if len(group) else None for family, group in selected_groups.items()}
    hits = np.zeros(len(n), dtype=int)
    second_hits = 0
    family_hits = dict.fromkeys(selected_groups, 0)
    rng = np.random.default_rng(seed)
    batch = min(128, max(1, 300_000 // max(1, len(mask))))
    weights = mask.astype(float)
    primary = mask[:, 0]
    for start in range(0, trials, batch):
        angles = rng.uniform(0, 2 * np.pi, (min(batch, trials - start), len(mask)))
        c, s = np.cos(angles), np.sin(angles)
        z_null = ((c @ weights) ** 2 + (s @ weights) ** 2) / np.maximum(n, 1)
        hits += (z_null >= z - 1e-12).sum(axis=0)
        if n[0]:
            cos2 = c[:, primary] ** 2 - s[:, primary] ** 2
            sin2 = 2 * c[:, primary] * s[:, primary]
            z2 = (cos2.sum(axis=1) ** 2 + sin2.sum(axis=1) ** 2) / n[0]
            second_hits += np.count_nonzero(z2 >= results["orders"][1]["z"] - 1e-12)
        for family, group in selected_groups.items():
            if len(group):
                family_hits[family] += np.count_nonzero(np.max(z_null[:, group], axis=1) >= z[maxima[family]] - 1e-12)

    def empirical(count):
        return float((count + 1) / (trials + 1))

    return dict(trials=trials, seed=seed, second=empirical(second_hits) if n[0] else None,
                rows={row["id"]: empirical(hits[i]) if n[i] else None for i, row in enumerate(results["rows"])},
                families={name: dict(cuts=len(selected_groups[name]),
                                     best=results["rows"][i]["id"] if i is not None else None,
                                     rawP=float(np.exp(-z[i])) if i is not None else None,
                                     p=empirical(family_hits[name]) if i is not None else None)
                          for name, i in maxima.items()})
