"""Карта чувствительности невзвешенного теста Рэлея при равномерной экспозиции."""

import argparse
import json
from pathlib import Path

import numpy as np

sizes = np.array([100, 150, 200, 288, 400, 523, 650, 800, 1000, 1200])
amplitudes = np.arange(0, 31, 2)
batch_size = 512
threshold = 0.05


def sample_angles(rng, amplitude, count):
    """Выборка из [1 + A cos(alpha)] / (2 pi) методом принятия–отбрасывания."""
    if amplitude == 0:
        return rng.uniform(0, 2 * np.pi, count)
    accepted = np.empty(count)
    written = 0
    while written < count:
        remaining = count - written
        candidates = max(64, int(np.ceil(1.02 * (1 + amplitude) * remaining)))
        angles = rng.uniform(0, 2 * np.pi, candidates)
        keep = rng.random(candidates) * (1 + amplitude) < 1 + amplitude * np.cos(angles)
        batch = angles[keep][:remaining]
        accepted[written:written + batch.size] = batch
        written += batch.size
    return accepted


def estimate_power(trials, seed):
    # Prefixes of each sample give the correct marginal experiment for every N.
    # Rows share simulated events, so estimates at different N are correlated.
    rng = np.random.default_rng(seed)
    detections = np.zeros((sizes.size, amplitudes.size), dtype=int)
    max_size = int(sizes[-1])
    indices = sizes - 1
    z_threshold = -np.log(threshold)
    for col, amplitude in enumerate(amplitudes / 100):
        for start in range(0, trials, batch_size):
            length = min(batch_size, trials - start)
            angles = sample_angles(rng, amplitude, length * max_size).reshape(length, max_size)
            c = np.cumsum(np.cos(angles), axis=1)[:, indices]
            s = np.cumsum(np.sin(angles), axis=1)[:, indices]
            detections[:, col] += np.count_nonzero((c**2 + s**2) / sizes > z_threshold, axis=0)
    return detections / trials


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trials", type=int, default=20_000)
    parser.add_argument("--seed", type=int, default=20261207)
    default_output = Path(__file__).resolve().parents[1] / "data" / "power-map.json"
    parser.add_argument("--output", type=Path, default=default_output)
    args = parser.parse_args()
    if args.trials < 1 or args.seed < 0:
        parser.error("Provide a positive number of trials and a nonnegative seed.")

    power = estimate_power(args.trials, args.seed)
    error = np.sqrt(power * (1 - power) / args.trials)
    data = {
        "sizes": sizes.tolist(),
        "amplitudes": amplitudes.tolist(),
        "power": power.tolist(),
        "standard_error": error.tolist(),
        "seed": args.seed,
        "trials": args.trials,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{sizes.size * amplitudes.size} scenarios saved to {args.output}")


if __name__ == "__main__":
    main()
