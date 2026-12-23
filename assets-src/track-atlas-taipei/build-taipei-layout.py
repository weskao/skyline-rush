"""Build the portable Taipei Heritage layout from race geometry and authoring kits."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "taipei",
    "title": "Taipei Heritage",
    "closeup_title": "Cheng’en Gate inspection",
    "closeup_station": 2070,
    "closeup_side": 38,
    "closeup_target_side": 71,
    "local_landmarks": {
        "taipei-runtime-office.blend": "office",
        "taipei-runtime-gate.blend": "gate",
        "taipei-runtime-temple.blend": "temple",
    },
    "archives": [
        ("01 · Office and arcades", "taipei-runtime-office.blend"),
        ("02 · Cheng’en Gate", "taipei-runtime-gate.blend"),
        ("03 · Temple", "taipei-runtime-temple.blend"),
        ("04 · Market stalls", "taipei-runtime-market-stalls.blend"),
        ("05 · Riverbank and quay", "taipei-runtime-riverbank.blend"),
        ("06 · Approach road studs", "taipei-runtime-approach-studs.blend"),
        ("07 · Boulevard palms", "taipei-runtime-boulevard-palms.blend"),
        ("08 · Festival barricades", "taipei-runtime-market-barriers.blend"),
        ("09 · Cheng’en Gate approach markings", "taipei-runtime-gate-hatch.blend"),
        ("10 · Office sidewalk planting", "taipei-runtime-office-planting.blend"),
        ("11 · Gate and office street arcades", "taipei-runtime-heritage-arcades.blend"),
        ("12 · Cheng’en Gate east plaza planters", "taipei-runtime-gate-planting.blend"),
        ("13 · Daylight block ground", "taipei-runtime-daylight-ground.blend"),
        ("14 · Civic boulevard shelters", "taipei-runtime-office-shelters.blend"),
        ("15 · Temple market ground", "taipei-runtime-market-ground.blend"),
        ("16 · Gate plaza ground", "taipei-runtime-gate-ground.blend"),
        ("17 · Riverside land frontage", "taipei-runtime-return-ground.blend"),
        ("18 · Parked scooters", "taipei-runtime-scooters.blend"),
        ("19 · Land between blocks", "taipei-runtime-gap-ground.blend"),
        ("20 · River street planting", "taipei-runtime-river-planting.blend"),
        ("21 · Market flower pots", "taipei-runtime-market-flowers.blend"),
    ],
})
