"""Unbinned harmonics, joint uncertainty, and analytic power."""
import math

import numpy as np
from scipy.stats import ncx2

SMALL_SAMPLE = 30


def from_sums(n, c, s, order=1):
    if not n:
        return dict(n=0, a=None, b=None, amplitude=None, phase=None, p=None, z=None)
    a, b = 2 * c / n, 2 * s / n
    amplitude = math.hypot(a, b)
    z = (c * c + s * s) / n
    phase = (math.degrees(math.atan2(b, a)) % 360) / order if amplitude >= 1e-14 else None
    return dict(n=int(n), a=float(a), b=float(b), amplitude=amplitude, phase=phase, p=math.exp(-z), z=float(z))


def ellipse_radius(n, var_cos, var_sin, covariance):
    """Conservative circular envelope of the asymptotic joint 95% ellipse."""
    if n < SMALL_SAMPLE:
        return np.full_like(var_cos, 4 * np.sqrt(np.log(80) / n), dtype=float)
    largest = (var_cos + var_sin + np.hypot(var_cos - var_sin, 2 * covariance)) / 2
    return np.sqrt(-2 * np.log(.05) * np.maximum(0, largest) / n)


def estimate(angles, order=1):
    rad = np.deg2rad(angles) * order
    x, y = np.cos(rad), np.sin(rad)
    n = len(x)
    result = from_sums(n, x.sum(), y.sum(), order)
    result.update(order=order, lower=None, upper=None, phaseError=None, seA=None, seB=None, radius=None)
    if not n:
        return result
    cov = np.cov(2 * np.stack((x, y)), ddof=1) if n > 1 else np.zeros((2, 2))
    radius = float(ellipse_radius(n, cov[0, 0], cov[1, 1], cov[0, 1]))
    amp = result["amplitude"]
    result.update(lower=max(0, amp - radius), upper=min(2, amp + radius), radius=radius,
                  approximate=n >= SMALL_SAMPLE,
                  seA=math.sqrt(max(0, cov[0, 0] / n)) if n > 1 else None,
                  seB=math.sqrt(max(0, cov[1, 1] / n)) if n > 1 else None,
                  phaseError=math.degrees(math.asin(radius / amp)) / order if radius < amp else None)
    return result


def power(n, amplitude, alpha=.05):
    return ncx2.sf(-2 * np.log(alpha), 2, np.asarray(n) * np.asarray(amplitude) ** 2 / 2)


def required_events(amplitude, alpha, target):
    if not amplitude:
        return None
    lo, hi = 0, 1
    while power(hi, amplitude, alpha) < target and hi < 2 ** 50:
        hi *= 2
    if power(hi, amplitude, alpha) < target:
        return None
    while hi - lo > 1:
        middle = (hi + lo) // 2
        if power(middle, amplitude, alpha) >= target:
            hi = middle
        else:
            lo = middle
    return hi
