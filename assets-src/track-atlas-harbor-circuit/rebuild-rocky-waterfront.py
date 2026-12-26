"""Replace only the editable rocky waterfront mesh (shore rocks and both verges) from the runtime verification export."""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

snapshot, output = sys.argv[sys.argv.index("--") + 1:]
data = json.loads(Path(snapshot).read_text())["parts"]["Rocky Waterfront"]
obj = bpy.data.objects["Rocky Waterfront"]
old, home = obj.data, obj.matrix_world.inverted()
mesh = bpy.data.meshes.new(old.name)
mesh.from_pydata([home @ Vector(p) for p in data["positions"]], [], data["triangles"])
mesh.update()
for poly in mesh.polygons:
    poly.use_smooth = True
mesh.normals_split_custom_set_from_vertices(data["normals"])
colors = mesh.color_attributes.new(name="Runtime Linear Color", type="FLOAT_COLOR", domain="POINT")
for cell, rgb in zip(colors.data, data["colors"], strict=True):
    cell.color = (*rgb, 1)
for material in old.materials:
    mesh.materials.append(material)
name = old.name
obj.data = mesh
bpy.data.meshes.remove(old)
mesh.name = name
bpy.ops.wm.save_as_mainfile(filepath=str(Path(output).resolve()), compress=True)
