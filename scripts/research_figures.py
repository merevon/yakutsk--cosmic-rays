"""Export publication figures as 300 dpi PNG and vector PDF."""
from argparse import ArgumentParser
import json
from pathlib import Path
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from analysis.figures import (cut_figure, grid_figure, harmonic_figures, monte_carlo_figures,
                              quality_figures, systematics_figure, temporal_figures)


def export(report, model, systematic, output):
    provenance = "Demonstration data · synthetic catalogue" if report["provenance"] == "demonstration" else "Experimental data · local analysis"
    study = report["study"]
    rows = study["rows"]
    output.mkdir(parents=True, exist_ok=True)

    def save(name, figure):
        figure.savefig(output / (name + ".png"), dpi=300)
        figure.savefig(output / (name + ".pdf"))
        plt.close(figure)

    for name, figure in {**quality_figures(report["quality"], provenance), **harmonic_figures(study, provenance)}.items():
        save(name, figure)
    for i, mode in enumerate(["interval", "threshold"]):
        subset = [row for row in rows if row["family"] == mode]
        for j, metric in enumerate(["amplitude", "phase", "p", "n", "power"]):
            save(f"{5 + 5*i + j:02d}_energy_{mode}_{metric}",
                 cut_figure(subset, metric, provenance, report["calibration"]))
    grid = [row for row in rows if row["family"] == "grid"]
    zenith = [row for row in rows if row["family"] == "zenith"]
    for metric in ["n", "amplitude", "phase", "p", "power"]:
        save("15_zenith_grid_" + metric, grid_figure(grid, provenance, metric))
    for metric in ["amplitude", "phase", "p", "n", "power"]:
        save("15b_zenith_" + metric, cut_figure(zenith, metric, provenance, report["calibration"], zenith=True))
    for name, figure in temporal_figures(study, provenance).items():
        save(name, figure)
    for name, figure in monte_carlo_figures(model).items():
        save(name, figure)
    save("26_systematic_coefficients", systematics_figure(systematic["scenarios"]))


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--analysis", type=Path, required=True)
    parser.add_argument("--model", type=Path, default=ROOT / "results/monte-carlo-baseline.json")
    parser.add_argument("--systematics", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=ROOT / "local-results/figures")
    args = parser.parse_args()
    inputs = [json.loads(path.read_text(encoding="utf-8")) for path in (args.analysis, args.model, args.systematics)]
    if inputs[0]["provenance"] == "local-experimental" and args.output.resolve().is_relative_to(ROOT) and not (
        args.output.resolve().is_relative_to(ROOT / "local-results")
    ):
        parser.error("Use local-results/ or a path outside the repository for experimental figures.")
    export(*inputs, args.output)
