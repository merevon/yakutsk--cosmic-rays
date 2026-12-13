"""Compare browser and Python aggregates on one shared synthetic catalogue."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from analysis.data import demonstration
from analysis.study import study


def compare(web, python, path="root"):
    if isinstance(python, dict):
        assert web.keys() == python.keys(), (path, web.keys(), python.keys())
        for key in python:
            compare(web[key], python[key], f"{path}.{key}")
    elif isinstance(python, list):
        assert len(web) == len(python), path
        for i, (left, right) in enumerate(zip(web, python)):
            compare(left, right, f"{path}[{i}]")
    elif isinstance(python, (int, float)) and not isinstance(python, bool):
        assert np.isclose(web, python, atol=1e-10, rtol=1e-10), (path, web, python)
    else:
        assert web == python, (path, web, python)


def main():
    code = """
import {demonstration} from './src/research/data.mjs';
import {catalogueStudy,energyEdges,energyThresholds} from './src/research/statistics.mjs';
const {events,quality} = demonstration();
const {study} = catalogueStudy(events,{
  edges:energyEdges, thresholds:energyThresholds, mainEnergy:8, mainZenith:60, injection:.2, alpha:.05,
});
console.log(JSON.stringify({quality,study}));
"""
    javascript = subprocess.run(["node", "--input-type=module", "-e", code],
                                cwd=ROOT, check=True, capture_output=True, text=True)
    reference = json.loads(javascript.stdout)
    data, quality = demonstration()
    python, masks = study(data)
    compare(reference, {"quality": quality, "study": python})
    print(f"Python and JavaScript agree within 1e-10 on {len(data)} events, {masks.shape[1]} cuts and both harmonics.")


if __name__ == "__main__":
    main()
