import json
from pathlib import Path
import tempfile
import unittest

import numpy as np

from analysis.data import calendar_date, demonstration, load_catalogue, selected
from analysis.harmonics import estimate, power, required_events
from analysis.simulation import model_systematics, simulate, wilson
from analysis.study import study, scan_null


class ResearchTest(unittest.TestCase):
    def test_quality_boundary_and_galactic_residual(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "sample.csv"
            boundary = f"{18 + np.log10(8):.17g};0;0;0.5;2000-02-29;96.337;-60.189;0;0"
            path.write_text("sd_energy;sd_ra;sd_dec;sd_theta;event_date;sd_l;sd_b;sd_exposure;gpstime\n" +
                            f"{boundary}\n{boundary}\n19;99;30;0.7;;;;0;\n19;99;91;0.8;not-a-date;;;0;0\n")
            frame, report = load_catalogue(path)
        self.assertEqual((report["rows"], report["duplicates"], report["rejected"], report["dated"]), (4, 1, 1, 1))
        self.assertEqual(report["columns"]["sd_exposure"]["zeros"], 4)
        self.assertLess(report["galactic"]["median"], .01)
        self.assertEqual(selected(frame, 4, 8).sum(), 1)
        self.assertEqual(selected(frame, 8).sum(), 1)
        self.assertIsNone(calendar_date("29.02.2001"))

    def test_empty_and_periodicity(self):
        self.assertIsNone(estimate([])["a"])
        self.assertIsNone(estimate([0, 90, 180, 270], 2)["phase"])
        self.assertAlmostEqual(estimate([350, 170], 2)["phase"], 170.)
        self.assertIsNone(estimate([10, 190], 2)["phaseError"])

    def test_scan_null_nesting(self):
        frame, _ = demonstration(500)
        result, masks = study(frame, main_energy=8, zenith=60)
        calibration = scan_null(result, masks, 200, 8)
        self.assertEqual(calibration, scan_null(result, masks, 200, 8))
        joint = calibration["families"]["joint"]
        self.assertGreaterEqual(joint["p"], calibration["rows"][joint["best"]])
        self.assertGreaterEqual(calibration["rows"]["main"], 1 / 201)
        first = result["temporal"]["byYear"][0]
        verified = frame[masks[:, 0]]
        verified = verified[verified.date.str[:4] != str(first["year"])]
        self.assertAlmostEqual(estimate(verified.ra)["amplitude"], first["omitted"]["amplitude"])

    def test_power_and_coverage(self):
        self.assertEqual(required_events(.2, .05, .8), 482)
        self.assertGreater(power(30000, .30, .001), .999)
        self.assertIsNone(required_events(0, .05, .8))
        self.assertGreater(wilson(0, 25)[1], 0)
        run = simulate(n=288, amplitude=.2, phase=25, trials=4500, seed=431)
        self.assertGreater(run["coverage"]["coverage"], .935)
        self.assertGreater(run["upperCoverage"], .95)
        self.assertAlmostEqual(run["levels"][0]["falseAlarm"], .05, delta=.015)
        self.assertAlmostEqual(run["levels"][0]["power"], power(288, .2), delta=.022)
        self.assertAlmostEqual(run["recoveredPhase"], 25., delta=4)
        self.assertLessEqual(run["amplitudeCoverage"], run["upperCoverage"])

    def test_model_exposure(self):
        scenarios = {row["id"]: row for row in model_systematics(n=500, trials=400, seed=32, acceptance=.25)}
        self.assertAlmostEqual(scenarios["baseline"]["meanA"], 0, delta=.035)
        self.assertAlmostEqual(scenarios["exposure"]["meanA"], .25, delta=.042)
        self.assertGreater(scenarios["small"]["meanR"], scenarios["baseline"]["meanR"])

    def test_model_asset_provenance(self):
        baseline = json.loads(Path("results/monte-carlo-baseline.json").read_text())
        self.assertEqual(baseline["provenance"], "monte-carlo")
        self.assertEqual([x["trials"] for x in baseline["scenario"]], [100_000] * 7)
        self.assertEqual(len(baseline["analytic_grid"]), 9 * 7 * 3)
        self.assertGreaterEqual(min(x["coverage"]["coverage"] for x in baseline["scenario"]), .95)


if __name__ == "__main__":
    unittest.main()
