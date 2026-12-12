"""Publication-size figures from aggregate research outputs."""
import math

import matplotlib.pyplot as plt
from matplotlib.patches import Circle
import numpy as np


def axes(title, xlabel, ylabel, provenance):
    fig, axis = plt.subplots(figsize=(7.1, 4.15), layout="constrained")
    fig.suptitle(provenance, fontsize=9, color="#475d6b")
    axis.set(title=title, xlabel=xlabel, ylabel=ylabel)
    axis.grid(alpha=.22)
    axis.set_axisbelow(True)
    axis.spines[["top", "right"]].set_visible(False)
    return fig, axis


def histogram_figure(hist, title, xlabel, provenance, percentage=False):
    fig, axis = axes(title, xlabel, "Count (events)", provenance)
    edges = np.asarray(hist["edges"]) * (100 if percentage else 1)
    axis.stairs(hist["counts"], edges, fill=True, alpha=.5, color="#137a73")
    if hist["under"] or hist["over"]:
        axis.text(.98, .96, f"Below / above bins: {hist['under']} / {hist['over']}",
                  ha="right", va="top", transform=axis.transAxes, fontsize=9)
    return fig


def quality_figures(report, provenance):
    return {
        "01_catalogue_energy": histogram_figure(report["energy"], "Catalogue energy distribution", "Energy (EeV)", provenance),
        "02_catalogue_zenith": histogram_figure(report["zenith"], "Catalogue zenith distribution", "Zenith angle (deg)", provenance),
    }


def harmonic_figures(result, provenance):
    n = result["orders"][0]["n"]
    fig, axis = axes("Right ascension and harmonic fits", "Right ascension (deg)", "Count per 20 deg", provenance)
    hist = result["rightAscension"]
    axis.stairs(hist["counts"], hist["edges"], label="Events", color="#455e82", fill=True, alpha=.28)
    angle = np.linspace(0, 360, 361)
    wave = np.deg2rad(angle)
    density = np.ones_like(wave)
    for record, color in zip(result["orders"], ["#10786a", "#98651d"]):
        k = record["order"]
        if record["a"] is None:
            continue
        # Exact integrals over a bin of width 20 deg, centered at each x value.
        density += np.sinc(k * 20 / 360) * (record["a"] * np.cos(k * wave) + record["b"] * np.sin(k * wave))
        axis.plot(angle, n * density / 18, color=color, label=f"Up to k = {k}")
    axis.set_xlim(0, 360)
    axis.legend()

    vector, polar = axes("Harmonic coefficients and joint 95% regions", "Coefficient a (%)", "Coefficient b (%)", provenance)
    for row, color in zip(result["orders"], ["#137a73", "#ae631d"]):
        if not row["n"]:
            continue
        a, b = 100 * row["a"], 100 * row["b"]
        polar.add_patch(Circle((a, b), 100 * row["radius"], alpha=.18, ec=color, fc=color))
        polar.plot([0, a], [0, b], "-o", c=color, label=f"k = {row['order']}")
    limit = max([.1, *(row["amplitude"] + row["radius"] for row in result["orders"] if row["n"])]) * 105
    polar.axhline(0, lw=.7, color="#9aacb7")
    polar.axvline(0, lw=.7, color="#9aacb7")
    polar.set(xlim=(-limit, limit), ylim=(-limit, limit), aspect="equal")
    if n:
        polar.legend()
    return {"03_ra_harmonics": fig, "04_polar_coefficients": vector}


def cut_figure(rows, metric, provenance, calibration=None, zenith=False):
    units = {"amplitude": "Amplitude (%)", "phase": "Phase (deg)", "p": "−log₁₀ p",
             "n": "Count (events)", "power": "Detection power (%)"}
    xlabel = "Zenith cut (deg)" if zenith else "Lower energy cut (EeV)"
    fig, axis = axes(units[metric].split(" (")[0] + " by selection", xlabel, units[metric], provenance)
    x = np.arange(len(rows))
    plotted, lows, highs = [], [], []
    for row in rows:
        h = row["harmonic"]
        if metric == "power":
            value = None if row["power"] is None else 100 * row["power"]
        elif metric == "amplitude":
            value = None if h["amplitude"] is None else 100 * h["amplitude"]
            if value is not None:
                lows.append(100 * h["lower"])
                highs.append(100 * h["upper"])
        elif metric == "p":
            value = None if h["z"] is None else h["z"] / math.log(10)
        else:
            value = h[metric]
        plotted.append(np.nan if value is None else value)
    axis.plot(x, plotted, "o" if metric == "phase" else "o-", color="#147364", label="Nominal")
    if metric == "amplitude":
        valid = np.isfinite(plotted)
        axis.vlines(x[valid], lows, highs, color="#137a73", lw=1.2, alpha=.7, label="95% interval")
        axis.legend()
    elif metric == "phase":
        for i, row in enumerate(rows):
            h = row["harmonic"]
            if h["phaseError"] is None:
                continue
            lo, hi = h["phase"] - h["phaseError"], h["phase"] + h["phaseError"]
            axis.vlines(i, max(0, lo), min(360, hi), color="#147364", lw=1)
            if lo < 0:
                axis.vlines(i, lo + 360, 360, color="#147364", lw=1)
            if hi > 360:
                axis.vlines(i, 0, hi - 360, color="#147364", lw=1)
        axis.set_ylim(0, 360)
    elif metric == "p" and calibration:
        emp = [calibration["rows"][row["id"]] for row in rows]
        axis.plot(x, [-math.log10(value) if value else np.nan for value in emp], "s--", color="#ae631d", label="Empirical")
        axis.legend()
    labels = [str(row["zenith"] if zenith else row["lo"]) + ("†" if 0 < row["harmonic"]["n"] < 30 else "") for row in rows]
    axis.set_xticks(x, labels)
    if metric == "power":
        axis.set_ylim(0, 102)
    return fig


def grid_figure(rows, provenance, metric="amplitude"):
    energy = sorted(set(row["lo"] for row in rows))
    cuts = sorted(set(row["zenith"] for row in rows))
    grid = np.full((len(energy), len(cuts)), np.nan)
    labels = {"n": "Count (events)", "amplitude": "First harmonic amplitude (%)", "phase": "Phase (deg)",
              "p": "−log₁₀ p (nominal)", "power": "Analytic detection power (%)"}
    for row in rows:
        h = row["harmonic"]
        if metric == "n":
            value = h["n"]
        elif metric == "amplitude":
            value = 100 * h["amplitude"] if h["n"] else None
        elif metric == "phase":
            value = h["phase"]
        elif metric == "p":
            value = h["z"] / math.log(10) if h["n"] else None
        else:
            value = 100 * row["power"] if row["power"] is not None else None
        grid[energy.index(row["lo"]), cuts.index(row["zenith"])] = value if value is not None else np.nan
    fig, axis = axes("Energy threshold × zenith cut", "Zenith cut (deg)", "Energy threshold (EeV)", provenance)
    axis.grid(False)
    image = axis.imshow(grid, cmap="twilight" if metric == "phase" else "viridis", origin="lower", aspect="auto",
                        vmin=0, vmax=360 if metric == "phase" else (100 if metric == "power" else None))
    axis.set_xticks(range(len(cuts)), cuts)
    axis.set_yticks(range(len(energy)), energy)
    fig.colorbar(image, ax=axis, label=labels[metric])
    return fig


def temporal_figures(result, provenance):
    temporal = result["temporal"]
    dated = temporal["byYear"]
    years = np.asarray([row["year"] for row in dated])
    figures = {}
    for key, title, xlabel, values in [
        ("16_yearly_counts", "Registrations by calendar year", "Calendar year",
         [(year, temporal["years"].get(str(year), 0)) for year in range(years.min(), years.max() + 1)] if len(years) else []),
        ("17_monthly_counts", "Registrations by calendar month", "Calendar month",
         list(enumerate(temporal["months"], 1))),
    ]:
        fig, axis = axes(title, xlabel, "Count (events)", provenance)
        if values:
            axis.bar(*zip(*values), color="#298579")
        figures[key] = fig
    fig, axis = axes("Energy spectra by decade", "Energy (EeV)", "Count (events)", provenance)
    for period in temporal["periods"]:
        axis.stairs(period["energy"]["counts"], period["energy"]["edges"], label=str(period["start"]) + "s")
    axis.set_xscale("symlog", linthresh=2)
    if temporal["periods"]:
        axis.legend()
    figures["18_energy_by_period"] = fig

    fig, axis = axes("Harmonic stability across years", "Calendar year", "Amplitude (%)", provenance)
    for label, key in [("Cumulative through year", "cumulative"), ("Exclude year", "omitted")]:
        axis.plot(years, [100 * row[key]["amplitude"] if row[key]["amplitude"] is not None else np.nan
                          for row in dated], "o-", ms=3, label=label)
    axis.legend()
    figures["19_temporal_amplitude"] = fig
    fig, axis = axes("Year-by-year coefficients", "Calendar year", "Harmonic coefficient (%)", provenance)
    for key in ["a", "b"]:
        axis.plot(years, [100 * row[key] for row in dated], "o", label=key)
    axis.axhline(0, lw=.7, color="#9aacb7")
    axis.legend()
    figures["20_year_coefficients"] = fig
    if result["influence"]["distribution"]:
        figures["21_event_omission"] = histogram_figure(result["influence"]["distribution"], "Leave-one-event-out influence",
                                                        "Coefficient vector shift (percentage points)", provenance, percentage=True)
    return figures


def monte_carlo_figures(grid):
    scenario = grid["scenario"]
    provenance = "Monte Carlo simulation · independent NumPy PCG64 ensembles"
    fig, axis = axes("Power at N = 288", "Injected amplitude (%)", "Detection probability (%)", provenance)
    x = 100 * np.asarray([row["amplitude"] for row in scenario])
    for i, level in enumerate(scenario[0]["levels"]):
        points = [row["levels"][i] for row in scenario]
        y = 100 * np.asarray([row["power"] for row in points])
        low, high = 100 * np.asarray([row["powerCI"] for row in points]).T
        axis.errorbar(x, y, yerr=[y - low, high - y], marker="o", capsize=3, label=f"p < {level['alpha']}")
        axis.plot(x, [100 * row["analyticPower"] for row in points], ":",
                  color=axis.get_lines()[-1].get_color())
    axis.set_ylim(0, 102)
    axis.legend(title="Dotted: asymptotic power")
    null, axis = axes("Amplitude distribution under isotropy", "Reconstructed amplitude (%)", "Probability per bin (%)", provenance)
    snapshot = scenario[0]
    hist = snapshot["nullDistribution"]
    axis.stairs(100 * np.asarray(hist["counts"]) / snapshot["trials"], 100 * np.asarray(hist["edges"]),
                fill=True, alpha=.35, label="Empirical")
    axis.stairs(100 * np.asarray(snapshot["analyticBins"]), 100 * np.asarray(hist["edges"]), label="Rayleigh approximation")
    axis.legend()
    bias, axis = axes("Positive amplitude bias", "Injected amplitude (%)", "Mean bias (percentage points)", provenance)
    axis.errorbar(x, [100 * row["bias"] for row in scenario], yerr=[100 * (row["biasSE"] or 0) for row in scenario],
                  fmt="o-", capsize=3)
    phase_axis = axis.twinx()
    phase_axis.plot(x, [row["phaseRMS"] if row["phaseRMS"] is not None else np.nan for row in scenario],
                    "s--", color="#9a5c1f")
    phase_axis.set_ylabel("Circular phase RMS (deg)", color="#9a5c1f")

    matrix, axis = axes("Detection power by sample size at A = 20%", "Sample size (events)", "Detection probability (%)", provenance)
    curves = [row for row in grid["analytic_grid"] if abs(row["amplitude"] - .2) < 1e-8]
    distinct = sorted(set(row["alpha"] for row in curves), reverse=True)
    simulated = sorted([*grid["sample_size_checks"], scenario[4]], key=lambda row: row["n"])
    for i, alpha in enumerate(distinct):
        rows = [row for row in curves if row["alpha"] == alpha]
        line, = axis.plot([row["n"] for row in rows], [100 * row["power"] for row in rows], "-", label=f"p < {alpha}")
        axis.plot([row["n"] for row in simulated], [100 * row["levels"][i]["power"] for row in simulated],
                  "o", ms=3, color=line.get_color())
    axis.set(xscale="log", ylim=(0, 102))
    axis.legend(title="Markers: simulation")
    return {"22_mc_sensitivity": fig, "23_mc_null_distribution": null, "24_mc_bias_and_phase": bias,
            "25_mc_sample_sizes": matrix}


def systematics_figure(rows):
    fig, axis = axes("Systematic-model scenarios", "Recovered harmonic coefficient (%)", "Modelled perturbation",
                     "Monte Carlo simulation · illustrative detector scenarios")
    y = np.arange(len(rows))
    for label, key, offset in [("a₁", "meanA", -.11), ("b₁", "meanB", .11)]:
        axis.plot([100 * row[key] if row[key] is not None else np.nan for row in rows], y + offset, "o", label=label)
    axis.set_yticks(y, [row["id"] for row in rows])
    axis.invert_yaxis()
    axis.axvline(0, lw=.7, color="#9aacb7")
    axis.legend()
    return fig
