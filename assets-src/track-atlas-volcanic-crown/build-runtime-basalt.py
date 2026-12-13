"""Build editable Blender terrain from the exact streamed Volcanic Crown rim."""
import json
from pathlib import Path
import subprocess
import bpy

here = Path(__file__).resolve().parent
terrain = json.loads(subprocess.run(
    ['node', str(here / 'export-runtime-basalt.mjs')], cwd=here.parent.parent,
    check=True, capture_output=True, text=True,
).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

material = bpy.data.materials.new('Volcanic basalt · vertex strata')
material.use_nodes = True
shader = material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .94
palette = material.node_tree.nodes.new('ShaderNodeVertexColor')
palette.layer_name = 'AtlasColor'
material.node_tree.links.new(palette.outputs['Color'], shader.inputs['Base Color'])

sectors = {}
for bank in terrain:
    edge, index, side = (bank[key] for key in ('edge', 'index', 'side'))
    if edge not in sectors:
        sector = bpy.data.collections.new(edge)
        scene.collection.children.link(sector)
        sectors[edge] = sector
    name = f'{edge} · {index:02d} · {side} basalt bank'
    points, faces, colors = (bank[key] for key in ('points', 'faces', 'colors'))
    # Three.js right-handed Y-up to Blender right-handed Z-up. The source is
    # already world-placed; separate editable chunks have nearby local origins.
    xyz = [(x, -z, y) for x, y, z in zip(points[0::3], points[1::3], points[2::3])]
    origin = xyz[0]
    verts = [tuple(value - origin[axis] for axis, value in enumerate(point)) for point in xyz]
    triangles = list(zip(faces[0::3], faces[1::3], faces[2::3]))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], triangles)
    if mesh.validate(verbose=True):
        raise ValueError(f'Blender altered invalid geometry: {name}')
    mesh.update()
    atlas = mesh.color_attributes.new(name='AtlasColor', type='FLOAT_COLOR', domain='POINT')
    for i, rgb in enumerate(zip(colors[0::3], colors[1::3], colors[2::3])):
        atlas.data[i].color = (*rgb, 1)
    part = bpy.data.objects.new(name, mesh)
    part.location = origin
    part.data.materials.append(material)
    sectors[edge].objects.link(part)
    assert len(mesh.vertices) == len(xyz) == len(atlas.data)
    assert len(mesh.polygons) == len(triangles)

bpy.context.preferences.filepaths.save_version = 0
scene.unit_settings.system = 'METRIC'
scene['runtime_source'] = 'src/courses/volcanic-basalt-rim.ts'
bpy.ops.wm.save_as_mainfile(filepath=str(here / 'volcanic-crown-runtime-basalt.blend'), compress=True)
