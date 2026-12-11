"""Independent NumPy/healpy/SciPy reference for the browser analysis."""
import argparse
import ast
import json
from pathlib import Path

import healpy as hp
import numpy as np
from scipy.stats import ncx2

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "tests" / "reference.json"


def notebook_functions(path):
    if path is None:
        return {}
    wanted = {"Rayleigh", "exposure", "LiMaMap", "top_hat_beam", "LoadSmoothedMap"}
    definitions = {}
    for cell in json.loads(path.read_text())["cells"]:
        if cell["cell_type"] != "code":
            continue
        source = "".join(cell["source"])
        try:
            syntax = ast.parse(source)
        except SyntaxError:
            continue
        for node in syntax.body:
            if isinstance(node, ast.FunctionDef) and node.name in wanted:
                definitions[node.name] = node
    if definitions.keys() != wanted:
        raise ValueError(f"Missing notebook functions: {wanted - definitions.keys()}")
    namespace = {"np": np, "hp": hp, "LATITUDE": 61.7}
    exec(compile(ast.Module(list(definitions.values()), type_ignores=[]), str(path), "exec"), namespace)
    return namespace


def synthetic_events():
    i = np.arange(360)
    ra = (13.7 + 137.507764 * i) % 360
    dec = -6 + 88 * ((i * 29) % 359) / 359
    energy = 2.0 + ((i * 7) % 31) / 2
    zenith = 8.0 + (i * 3) % 63
    return np.column_stack((ra, dec, energy, zenith))


def exposure_weight(dec, theta_max):
    lat = np.radians(61.7)
    a = np.cos(lat) * np.cos(dec)
    b = np.sin(lat) * np.sin(dec)
    hm = np.arccos(np.clip((np.cos(theta_max) - b) / a, -1, 1))
    return np.maximum(0, a * np.sin(hm) + b * hm)


def unweighted_rayleigh(angles):
    radians = np.radians(angles)
    c, s = np.cos(radians).sum(), np.sin(radians).sum()
    z = (c * c + s * s) / len(radians)
    return [2 * np.hypot(c, s) / len(radians), np.arctan2(s, c) % (2 * np.pi), np.exp(-z)]


def signed_li_ma(on, off, alpha):
    total = on + off
    fraction = alpha / (1 + alpha)
    with np.errstate(divide="ignore", invalid="ignore"):
        t1 = np.where(on > 0, on * np.log(on / (total * fraction)), 0)
        t2 = np.where(off > 0, off * np.log(off / (total * (1 - fraction))), 0)
    return np.sign(on - fraction * total) * np.sqrt(np.maximum(0, 2 * (t1 + t2)))


def smooth_harmonic(values, radius_deg, nside):
    angle = np.radians(radius_deg)
    theta = np.linspace(0, np.pi, 10_000)
    kernel = hp.sphtfunc.beam2bl((theta <= angle).astype(float), theta, lmax=nside * 3)
    return hp.smoothing(values, beam_window=kernel) / (2 * np.pi * (1 - np.cos(angle)))


def run(notebook=None):
    original = notebook_functions(notebook)
    nside, radius = 16, 45
    events = synthetic_events()
    selection = events[(events[:, 2] > 4) & (events[:, 3] <= 60)]
    n = len(selection)
    pixel = np.arange(hp.nside2npix(nside))
    lon, lat = hp.pix2ang(nside, pixel, lonlat=True, nest=False)
    exp = original.get("exposure", exposure_weight)(np.radians(lat), np.radians(60))
    exp = exp / exp.sum()
    native_pixels = hp.ang2pix(nside, selection[:, 0], selection[:, 1], lonlat=True)
    counts = np.bincount(native_pixels, minlength=len(pixel))
    vectors = np.stack(hp.pix2vec(nside, pixel), axis=1)
    membership = vectors @ vectors.T >= np.cos(np.radians(radius))
    exposure_fraction = membership @ exp
    counts_on = membership @ counts
    valid = (exp > 0) & (exposure_fraction > 0) & (exposure_fraction < 1)
    flux = np.full(len(pixel), np.nan)
    significance = flux.copy()
    fraction = exposure_fraction[valid]
    on = counts_on[valid]
    flux[valid] = on / (n * fraction)
    if "LiMaMap" in original:
        significance[valid] = original["LiMaMap"](nside, on.astype(float), (n - on).astype(float), fraction / (1 - fraction))
    else:
        significance[valid] = signed_li_ma(on, n - on, fraction / (1 - fraction))

    rescale = (2 * np.pi * (1 - np.cos(np.radians(radius)))) / hp.nside2pixarea(nside)
    smooth = original.get("LoadSmoothedMap", smooth_harmonic)
    approximate_fraction = smooth(exp, radius, nside) * rescale
    approximate_on = np.clip(smooth(counts.astype(float), radius, nside) * rescale, 0, n)
    joint = valid & (exposure_fraction >= 0.05) & (approximate_fraction > 0) & (approximate_fraction < 1)
    joint &= n * exposure_fraction >= 1
    approx_flux = approximate_on[joint] / (n * approximate_fraction[joint])
    approx_sig = signed_li_ma(approximate_on[joint], n - approximate_on[joint],
                              approximate_fraction[joint] / (1 - approximate_fraction[joint]))
    errors = {
        "pixels_compared": int(joint.sum()),
        "median_absolute_flux_difference": float(np.median(np.abs(flux[joint] - approx_flux))),
        "rms_significance_difference": float(np.sqrt(np.mean((significance[joint] - approx_sig) ** 2))),
    }
    harmonic = original.get("Rayleigh", unweighted_rayleigh)(selection[:, 0])
    indices = [0, 10, 100, 200, 400, 800, 1200, 1600, 2300, 3000]
    probes = []
    for i in indices:
        probes.append([i, lon[i], lat[i], int(counts_on[i]), exposure_fraction[i],
                       None if not valid[i] else flux[i], None if not valid[i] else significance[i]])
    return {
        "nside": nside, "radius_deg": radius, "events": events.tolist(), "selected_n": n,
        "rayleigh": [float(harmonic[0]), np.degrees(harmonic[1]), float(harmonic[2])],
        "probes": probes, "event_pixels": native_pixels.tolist(),
        "analytic_power": [[size, amplitude, float(ncx2.sf(-2 * np.log(0.05), 2, size * amplitude**2 / 2))]
                           for size, amplitude in [(288, 0), (288, 0.2), (523, 0.2), (1200, 0.3)]],
        "kernel_comparison": errors,
    }


def compare(actual, reference, path="root"):
    if isinstance(reference, dict):
        assert actual.keys() == reference.keys(), path
        for key in reference:
            compare(actual[key], reference[key], f"{path}.{key}")
    elif isinstance(reference, list):
        assert len(actual) == len(reference), path
        for i, value in enumerate(reference):
            compare(actual[i], value, f"{path}[{i}]")
    elif isinstance(reference, float):
        tolerance = 0.004 if "kernel_comparison" in path else 1e-10
        assert np.isclose(actual, reference, rtol=tolerance, atol=1e-10), (path, actual, reference)
    else:
        assert actual == reference, (path, actual, reference)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--notebook", type=Path)
    args = parser.parse_args()
    fixture = run(args.notebook)
    if args.check:
        compare(fixture, json.loads(FIXTURE.read_text()))
    else:
        FIXTURE.write_text(json.dumps(fixture, separators=(",", ":"), allow_nan=False) + "\n")
    print(json.dumps({key: fixture[key] for key in ("selected_n", "rayleigh", "kernel_comparison")}, indent=2))
