"""Execute clean research notebooks on the demonstration, without writing outputs."""
import os
from pathlib import Path

import nbformat
from nbclient import NotebookClient

root = Path(__file__).resolve().parents[1]
os.environ.pop("YAKUTSK_CATALOGUE", None)
os.environ["YAKUTSK_TRIALS"] = "128"
os.environ["MPLBACKEND"] = "Agg"
paths = sorted((root / "notebooks").glob("*.ipynb"))
assert len(paths) == 11
for path in paths:
    notebook = nbformat.read(path, as_version=4)
    for cell in notebook.cells:
        if cell.cell_type == "code":
            assert cell.execution_count is None and not cell.outputs, path
    NotebookClient(notebook, timeout=100, kernel_name="python3",
                   resources={"metadata": {"path": str(root)}}).execute()
    print(path.name, "passed")
