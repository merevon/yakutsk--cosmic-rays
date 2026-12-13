"""Compute a reproducible aggregate analysis from the demo or a local CSV."""
from argparse import ArgumentParser
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from analysis.data import demonstration, load_catalogue
from analysis.study import study, scan_null
from analysis.simulation import AMPLITUDES, SIZES, ALPHAS, event_requirements, model_systematics, sensitivity_grid, simulate


def comparison(summary, reference_path):
    """Targets are provided separately for local validation."""
    targets = json.loads(reference_path.read_text(encoding="utf-8"))
    named = {row["id"]: row["harmonic"] for row in summary["study"]["rows"]}
    actual = {"rows": summary["quality"]["rows"], "years": list(summary["quality"]["years"])}
    result = {}
    for key, observed in named.items():
        if key in targets:
            differences = {}
            for field, value in targets[key].items():
                delta = observed[field] - value if observed[field] is not None else None
                if field == "phase" and delta is not None:
                    delta = (delta + 180) % 360 - 180
                differences[field] = dict(observed=observed[field], target=value, difference=delta)
            result[key] = differences
    if "rows" in targets:
        result["rows"] = dict(observed=actual["rows"], target=targets["rows"],
                              difference=actual["rows"] - targets["rows"])
    if "period" in targets:
        period = [int(actual["years"][0]), int(actual["years"][-1])] if actual["years"] else []
        result["period"] = dict(observed=period, target=targets["period"], match=period == targets["period"])
    return result


def run(catalogue=None, trials=5000, seed=20261212, energy=8., zenith=60., amplitude=.2, alpha=.05):
    frame, quality = load_catalogue(catalogue) if catalogue else demonstration()
    parameters = dict(main_energy=energy, zenith=zenith, injection=amplitude, alpha=alpha)
    result, masks = study(frame, **parameters)
    return dict(provenance="local-experimental" if catalogue else "demonstration", settings=parameters,
                quality=quality, study=result, calibration=scan_null(result, masks, trials=trials, seed=seed))


def monte_carlo(trials=100_000, seed=20261212):
    rows = [simulate(n=288, amplitude=float(a), trials=trials, seed=seed + i)
            for i, a in enumerate(AMPLITUDES)]
    secondary = [simulate(n=n, amplitude=.2, trials=min(3000, trials), seed=seed + 50 + i, coverage=False)
                 for i, n in enumerate(SIZES) if n != 288]
    intervals = [simulate(n=n, amplitude=a, trials=min(10_000, trials), seed=seed + 100 + i, levels=[.05])
                 for i, (n, a) in enumerate([(10, .2), (30, .2), (100, .2), (523, .2), (288, .6), (288, 1.)])]
    return dict(provenance="monte-carlo", random_generator="NumPy PCG64", scenario=rows,
                sample_size_checks=secondary, interval_checks=intervals,
                analytic_grid=sensitivity_grid(),
                required_at_20_percent=[dict(alpha=alpha, targets=event_requirements(.2, alpha)) for alpha in ALPHAS])


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2) + "\n", encoding="utf-8")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--catalogue", type=Path)
    parser.add_argument("--reference-targets", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "local-results" / "analysis.json")
    parser.add_argument("--trials", type=int)
    parser.add_argument("--seed", type=int, default=20261212)
    parser.add_argument("--energy", type=float, default=8.)
    parser.add_argument("--zenith", type=float, default=60.)
    parser.add_argument("--amplitude", type=float, default=.2)
    parser.add_argument("--alpha", type=float, default=.05)
    parser.add_argument("--model-grid", action="store_true")
    parser.add_argument("--simulate", action="store_true", help="Run a single harmonic ensemble at the specified settings.")
    parser.add_argument("--size", type=int, default=288, help="Event count for --simulate.")
    parser.add_argument("--phase", type=float, default=22., help="Injected phase in degrees for --simulate.")
    parser.add_argument("--systematics", action="store_true")
    options = parser.parse_args()
    if options.catalogue and options.output.resolve().is_relative_to(ROOT) and not options.output.resolve().is_relative_to(ROOT / "local-results"):
        parser.error("Use local-results/ or a path outside the repository for experimental outputs.")
    if not (options.energy >= 0 and 0 <= options.zenith <= 60 and 0 <= options.amplitude <= 1 and
            0 < options.alpha < 1 and options.seed >= 0) or options.trials is not None and options.trials < 1:
        parser.error("Invalid trial, seed, cut, amplitude or significance level.")
    if options.reference_targets and not options.catalogue:
        parser.error("--reference-targets is for independent validation of a local catalogue.")
    if sum(map(bool, (options.model_grid, options.simulate, options.systematics))) > 1 or (
        options.catalogue and any((options.model_grid, options.simulate, options.systematics))
    ):
        parser.error("Select one research operation.")
    if options.model_grid:
        result = monte_carlo(options.trials or 100_000, options.seed)
    elif options.simulate:
        result = dict(provenance="monte-carlo", **simulate(
            options.size, options.amplitude, options.phase, options.trials or 100_000, options.seed, [options.alpha]))
    elif options.systematics:
        settings = dict(n=options.size, trials=options.trials or 1000, seed=options.seed, threshold=options.energy,
                        amplitude=options.amplitude, phase=options.phase)
        result = dict(provenance="simulation", settings=settings, scenarios=model_systematics(**settings))
    else:
        result = run(options.catalogue, options.trials or 5000, options.seed, options.energy, options.zenith,
                     options.amplitude, options.alpha)
        if options.reference_targets:
            result["notebook_comparison"] = comparison(result, options.reference_targets)
    write_json(options.output, result)
    print(f"{result['provenance']} → {options.output}")


if __name__ == "__main__":
    main()
