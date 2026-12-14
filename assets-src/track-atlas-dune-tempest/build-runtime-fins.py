"""Build the editable Blender source of the exact streamed Dune sandstone fins."""
import json
import math
from pathlib import Path
import subprocess
import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
data = json.loads(subprocess.run(
    ["node", str(HERE / "export-runtime-fins.mjs")],
    cwd=ROOT, check=True, capture_output=True, text=True,
).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)

rock = bpy.data.materials.new("Dune sandstone · baked strata")
rock.use_nodes = True
nodes = rock.node_tree.nodes
base_shader = nodes.get('Principled BSDF')
base_shader.inputs['Roughness'].default_value = 1
palette = nodes.new('ShaderNodeVertexColor')
palette.layer_name = 'AtlasColor'
rock.node_tree.links.new(palette.outputs['Color'], base_shader.inputs['Base Color'])

for edge_id, entry in data.items():
    dest = bpy.data.collections.new(edge_id)
    bpy.context.scene.collection.children.link(dest)
    points, colors, faces = entry['points'], entry['colors'], entry['faces']
    step = entry['verticesPerFin']
    for start in range(0, len(points) // 3, step):
        count = start // step + 1
        xyz = []
        for i in range(start, start + step):
            x, y, z = points[3*i:3*i+3]
            xyz.append((x, -z, y))  # Three Y-up -> Blender Z-up.
        anchor = tuple(sum(point[axis] for point in xyz[:5]) / 5 for axis in range(3))
        local = [tuple(point[axis] - anchor[axis] for axis in range(3)) for point in xyz]
        indices = []
        for i in range(0, len(faces), 3):
            face = faces[i:i+3]
            if start <= face[0] < start + step:
                if not all(start <= value < start + step for value in face):
                    raise ValueError("A mesh triangle crosses editable pieces")
                indices.append(tuple(value - start for value in face))
        name = f"{edge_id} · fin {count:02d}"
        geometry = bpy.data.meshes.new(name)
        geometry.from_pydata(local, [], indices)
        if geometry.validate(verbose=True):
            raise ValueError(f"Invalid authored mesh for {name}")
        geometry.update()
        atlas_color = geometry.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
        for i, element in enumerate(atlas_color.data):
            r, g, b = colors[3*(start+i):3*(start+i)+3]
            if not all(math.isfinite(v) for v in (r, g, b)):
                raise ValueError("Invalid color")
            element.color = (r, g, b, 1)
        part = bpy.data.objects.new(name, geometry)
        part.location = anchor
        part.data.materials.append(rock)
        dest.objects.link(part)

bpy.context.preferences.filepaths.save_version = 0
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.scene["runtime_source"] = "src/courses/dune-sandstone-fins.ts"
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'dune-tempest-runtime-fins.blend'), compress=True)
