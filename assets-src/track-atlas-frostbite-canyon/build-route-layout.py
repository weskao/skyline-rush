"""Build the portable Frostbite Canyon measured-route review file."""
from pathlib import Path
from runpy import run_path

def show_exact_surfaces(scene):
    for obj in scene.objects:
        if obj.get("atlas_kind") in {"road", "air_deck", "air_span"}:
            obj.hide_render = True
            obj.display_type = "WIRE"


run_path(str(Path(__file__).resolve().parents[1] / "assemble-track-layout.py"), init_globals={
    "track_id": "frostbite-canyon",
    "title": "Frostbite Canyon",
    "closeup_title": "Ice waterfall inspection",
    "closeup_station": 3630,
    "closeup_side": 0,
    "layout_preview": show_exact_surfaces,
    "archives": [
        ("01 · Sentinel ridges", "frostbite-sentinel-ridges.blend"),
        ("02 · Frozen waterfall", "frostbite-runtime-waterfall.blend"),
        ("03 · Finish basin ice", "frostbite-runtime-basin-ice.blend"),
        ("04 · Ice cliff terraces", "frostbite-runtime-cliff-terraces.blend"),
        ("05 · Finish buffer markers", "frostbite-runtime-runout-markers.blend"),
        ("06 · Hairpin shoulder anchor feet", "frostbite-runtime-shoulder-anchors.blend"),
        ("07 · Base race terrain", "frostbite-runtime-terrain.blend"),
        ("10 · Exact race road and ice paint", "frostbite-runtime-road.blend"),
        ("11 · Exact ice shortcut bridges", "frostbite-runtime-shortcuts.blend"),
        ("12 · Exact arch, crystals and delineators", "frostbite-runtime-landmarks.blend"),
        ("13 · Terminal glacier horizon", "frostbite-runtime-basin-horizon.blend"),
    ],
})
