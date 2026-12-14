"""Build the portable Alpine Rail Pass layout from measuring frames and authoring kits."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "alpine",
    "title": "Alpine Rail Pass",
    "closeup_title": "Rack rail gallery inspection",
    "closeup_station": 3480,
    "closeup_side": -27,
    "archives": [
        ("01 · Granite retaining walls", "alpine-runtime-granite.blend"),
        ("02 · Rack rail bed", "alpine-runtime-rack-bed.blend"),
        ("03 · Rack rail snow canopy", "alpine-runtime-rack-gallery.blend"),
        ("04 · Rack rail portals", "alpine-runtime-rack-portals.blend"),
        ("05 · Mountain snow fences", "alpine-runtime-snowbreaks.blend"),
        ("06 · Descent stone parapets", "alpine-runtime-descent-parapets.blend"),
        ("07 · Rack rail overhead line", "alpine-runtime-rack-catenary.blend"),
        ("08 · Continuous Alpine slopes", "alpine-runtime-slope-banks.blend"),
        ("09 · Parked rack railway train", "alpine-runtime-rack-train.blend"),
        ("10 · Broken rock at the snow chute", "alpine-runtime-chute-scree.blend"),
        ("11 · Far hillside and valley floor", "alpine-runtime-descent-valley.blend"),
        ("12 · Maintenance hut slate gables", "alpine-runtime-hut-roofs.blend"),
        ("13 · Seated granite in the uphill, rail and descent sections", "alpine-runtime-uphill-rocks.blend"),
        ("14 · Seated Alpine pines", "alpine-runtime-pine-footings.blend"),
        ("15 · Alpine avalanche crest", "alpine-runtime-avalanche-landmark.blend"),
    ],
})
