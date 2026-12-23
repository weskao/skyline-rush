"""Compare independently placed editable scooters against the exact race mesh."""
from pathlib import Path
from runpy import run_path
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
tool=run_path(str(here/"build-runtime-scooters.py"))
data=tool["extract"]()
poses={(r["s"],r["side"]):r for r in data["rows"]}
objects=[obj for obj in bpy.context.scene.objects if obj.get("source_file")=="taipei-runtime-scooters.blend"]
if not objects and bpy.context.scene.get("runtime_source")=="src/taipei-scooter.ts":
    objects=[obj for obj in bpy.context.scene.objects if "race_station_m" in obj and "road_side" in obj]
assert len(objects)==len(poses)==94
mesh,={obj.data for obj in objects}
for obj in objects:
    at=poses[obj["race_station_m"],obj["road_side"]]
    expected=tool["matrix_for"](at["m"])
    assert max(abs(x-y) for left,right in zip(expected,obj.matrix_world) for x,y in zip(left,right)) < .001
positions, colors, indices = [data[k] for k in ("p","c","i")]
ink=mesh.color_attributes["AtlasColor"].data
assert len(mesh.vertices)==len(ink)==len(positions)//3
assert len(mesh.polygons)==len(indices)//3==236
for i,vert in enumerate(mesh.vertices):
    x,y,z=positions[3*i:3*i+3]
    assert (vert.co-Vector((x,-z,y))).length < .00001
    assert max(abs(a-b) for a,b in zip(ink[i].color[:3],colors[3*i:3*i+3])) < .000001
assert all(tuple(face.vertices)==tuple(indices[3*i:3*i+3]) for i,face in enumerate(mesh.polygons))
print("Verified 94 exact parked scooter matrices, one 236-triangle mesh, indices and colors.")
