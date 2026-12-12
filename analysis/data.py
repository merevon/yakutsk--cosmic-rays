"""Catalogue validation. A valid date is optional for the direction analysis."""
import csv
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
import math
import re

import numpy as np
import pandas as pd
from astropy.coordinates import SkyCoord
from astropy import units as u

CANONICAL = ("energy_eev", "ra_deg", "dec_deg", "zenith_deg")
NOTEBOOK = ("sd_energy", "sd_ra", "sd_dec", "sd_theta")
EXTRAS = ("event_date", "gpstime", "sd_l", "sd_b", "sd_particle", "sd_exposure")
ENERGY_EDGES = [0, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]
DEMO_SEED = 20261212


def calendar_date(value):
    iso = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", value)
    day_first = re.fullmatch(r"(\d{2})[./](\d{2})[./](\d{4})", value)
    if not (iso or day_first):
        return None
    year, month, day = map(int, iso.groups() if iso else day_first.groups()[::-1])
    try:
        return date(year, month, day).isoformat() if 1900 <= year <= 2100 else None
    except ValueError:
        return None


def number(value):
    try:
        result = float(value)
        return result if math.isfinite(result) else float("nan")
    except (ValueError, TypeError):
        return float("nan")


def energy_value(log_energy):
    try:
        return 10 ** (log_energy - 18)
    except OverflowError:
        return math.inf


def valid_number(name, x):
    if not math.isfinite(x):
        return False
    if name in {"ra_deg", "sd_ra", "sd_l"}:
        return 0 <= x <= 360
    if name in {"dec_deg", "sd_dec", "sd_b"}:
        return -90 <= x <= 90
    if name == "zenith_deg":
        return 0 <= x <= 180
    if name == "sd_theta":
        return -1 <= x <= 1
    if name == "energy_eev":
        return x > 0
    if name == "sd_energy":
        energy = energy_value(x)
        return math.isfinite(energy) and energy > 0
    return True


def load_catalogue(path):
    """Return a DataFrame and an aggregate audit. No raw fields enter the audit."""
    with Path(path).open(encoding="utf-8-sig", newline="") as stream:
        first_line = stream.readline()
        stream.seek(0)
        reader = csv.reader(stream, delimiter=";" if ";" in first_line else ",", strict=True)
        header = [item.strip().lower() for item in next(reader, [])]
        if len(set(header)) != len(header):
            raise ValueError("Duplicate CSV headers")
        if set(CANONICAL).issubset(header):
            primary, schema = CANONICAL, "canonical"
        elif set(NOTEBOOK).issubset(header):
            primary, schema = NOTEBOOK, "notebook"
        else:
            raise ValueError("Missing canonical or notebook CSV headers")
        present = [*primary, *(name for name in EXTRAS if name in header)]
        positions = [header.index(name) for name in present]
        columns = {name: {"missing": 0, "zeros": 0, "invalid": 0} for name in present}
        seen, rows, galactic = set(), [], []
        total = duplicates = rejected = 0
        for line in reader:
            if not line or len(line) == 1 and not line[0].strip():
                continue
            total += 1
            row = tuple(value.strip() for value in line)
            fields = {name: row[i] if i < len(row) else "" for name, i in zip(present, positions)}
            nums = {k: number(v) for k, v in fields.items() if k != "event_date"}
            cal_date = calendar_date(fields.get("event_date", ""))
            for k, value in fields.items():
                if not value:
                    columns[k]["missing"] += 1
                elif k == "event_date":
                    columns[k]["invalid"] += int(cal_date is None)
                else:
                    columns[k]["zeros"] += int(nums[k] == 0)
                    columns[k]["invalid"] += int(not valid_number(k, nums[k]))
            if row in seen:
                duplicates += 1
                continue
            seen.add(row)
            if len(row) != len(header) or not all(valid_number(k, nums[k]) for k in primary):
                rejected += 1
                continue
            energy, ra, dec, theta = (nums[k] for k in primary)
            rows.append((energy_value(energy) if schema == "notebook" else energy, ra % 360, dec,
                         math.degrees(math.acos(theta)) if schema == "notebook" else theta,
                         cal_date, energy if schema == "notebook" else None))
            l, b = nums.get("sd_l", np.nan), nums.get("sd_b", np.nan)
            if valid_number("sd_l", l) and valid_number("sd_b", b):
                galactic.append((ra % 360, dec, l % 360, b))
    if not total:
        raise ValueError("The catalogue contains no event rows")
    frame = pd.DataFrame(rows, columns=["energy", "ra", "dec", "zenith", "date", "log_energy"])
    gal = {"n": len(galactic), "median": None, "overOneDegree": 0}
    if galactic:
        ra, dec, l, b = np.asarray(galactic).T
        converted = SkyCoord(ra=ra * u.deg, dec=dec * u.deg, frame="icrs").galactic
        residual = converted.separation(SkyCoord(l=l * u.deg, b=b * u.deg, frame="galactic")).deg
        gal.update(median=float(np.median(residual)), overOneDegree=int(np.count_nonzero(residual > 1)))
    counts = dict(schema=schema, rows=total, duplicates=duplicates, rejected=rejected, columns=columns, galactic=gal)
    return frame, quality(frame, counts)


def rng32(seed):
    """Mulberry32 shared with the web demo. Scientific simulations use NumPy PCG64."""
    mask = 2 ** 32 - 1
    state = seed & mask

    def draw():
        nonlocal state
        state = (state + 0x6d2b79f5) & mask
        bits = ((state ^ (state >> 15)) * (1 | state)) & mask
        bits ^= (bits + (((bits ^ (bits >> 7)) * (61 | bits)) & mask)) & mask
        return (bits ^ (bits >> 14)) / 2 ** 32

    return draw


def demonstration(size=2800):
    draw = rng32(DEMO_SEED)
    draw_date = rng32(DEMO_SEED ^ 0x72a479af)
    origin = date(1990, 1, 1)
    latitude = math.radians(61.7)
    rows = []
    while len(rows) < size:
        ra = draw() * 360
        if draw() * 1.18 >= 1 + .18 * math.cos(math.radians(ra - 130)):
            continue
        theta = math.asin(math.sin(math.radians(60)) * math.sqrt(draw()))
        azimuth = draw() * 2 * math.pi
        dec = math.asin(math.sin(latitude) * math.cos(theta) + math.cos(latitude) * math.sin(theta) * math.cos(azimuth))
        energy = 2 * (1 - draw() * (1 - 40 ** -1.7)) ** (-1 / 1.7)
        day = origin + timedelta(days=int(draw_date() * 24 * 365))
        rows.append((energy, ra, math.degrees(dec), math.degrees(theta), day.isoformat(), None))
    frame = pd.DataFrame(rows, columns=["energy", "ra", "dec", "zenith", "date", "log_energy"])
    counts = dict(schema="synthetic", rows=size, duplicates=0, rejected=0, columns={},
                  galactic={"n": 0, "median": None, "overOneDegree": 0})
    return frame, quality(frame, counts)


def selected(frame, low, high=np.inf, zenith=60):
    energy = frame.energy.to_numpy(dtype=float)
    log = frame.log_energy.to_numpy(dtype=float)
    notebook = np.isfinite(log)
    low_log = 18 + np.log10(low) if low > 0 else -np.inf
    high_log = 18 + np.log10(high)
    lower_match = np.where(notebook, log > low_log, energy > low)
    upper_match = np.where(notebook, log <= high_log, energy <= high)
    return lower_match & upper_match & (frame.zenith.to_numpy(dtype=float) <= zenith + 1e-10)


def histogram(values, edges):
    values = np.asarray(values, dtype=float)
    counts, _ = np.histogram(values, bins=edges)
    return {"edges": list(edges), "counts": counts.tolist(),
            "under": int(np.count_nonzero(values < edges[0])), "over": int(np.count_nonzero(values > edges[-1]))}


def calendar_counts(frame):
    dates = frame.date.dropna()
    years = dict(sorted(Counter(dates.str.slice(0, 4)).items())) if len(dates) else {}
    months = np.bincount(dates.str.slice(5, 7).astype(int).to_numpy(), minlength=13)[1:] if len(dates) else np.zeros(12, dtype=int)
    return {"years": years, "months": months.tolist(), "dated": len(dates)}


def quality(frame, counts):
    filters = (("zenith", 0, np.inf), ("above2", 2, np.inf), ("above4", 4, np.inf), ("4to8", 4, 8), ("above8", 8, np.inf))
    stages = [["rows", counts["rows"]], ["unique", counts["rows"] - counts["duplicates"]], ["valid", len(frame)]]
    stages.extend([name, int(selected(frame, lo, hi).sum())] for name, lo, hi in filters)
    return {**counts, **calendar_counts(frame), "stages": stages, "energy": histogram(frame.energy, ENERGY_EDGES),
            "zenith": histogram(frame.zenith, list(range(0, 181, 10)))}


def energy_stats(frame):
    return {"median": float(frame.energy.median()), "mean": float(frame.energy.mean())} if len(frame) else {"median": None, "mean": None}
