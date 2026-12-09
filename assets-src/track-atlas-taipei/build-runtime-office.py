"""Compatibility entry point for the Taipei editable landmark exports."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "build-runtime-world-tour-landmark.py"), run_name="__main__")
