"""Check the native Volcanic landscape keeps the ridge opposite its flowing lava."""
from pathlib import Path
import bpy

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "volcanic-crown-route-layout.blend"))
scene = bpy.context.scene
basalt = [obj for obj in scene.objects if obj.get("source_file") == "volcanic-crown-runtime-basalt.blend"]
banks = [obj for obj in scene.objects if obj.get("source_file") == "volcanic-crown-runtime-lava-banks.blend"]
edges = {"ground-3", "ground-4", "ground-5", "ground-6"}
mid = [obj for obj in basalt if obj.name.split(" · ")[0] in edges]
assert len(mid) == 29
assert {obj.name.split(" · ")[0] for obj in mid} == edges
assert all(obj.name.endswith("left basalt bank") and "AtlasColor" in obj.data.color_attributes for obj in mid)
assert len(basalt)-len(mid) == 26 and len(banks) == 22
assert not bpy.data.libraries
print(f"{len(mid)} left-side ridge tiles and {len(banks)} existing lava banks, portable.")
