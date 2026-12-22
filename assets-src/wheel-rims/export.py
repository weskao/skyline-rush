"""Export only the editable game meshes. Never include gauges or high-resolution studies."""
import json
import struct
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils.bvhtree import BVHTree

folder, *names = sys.argv[sys.argv.index('--')+1:]
bpy.ops.object.select_all(action='DESELECT')
if 'lattice' in names:
    names.append('titanium')
for name in names:
    obj = bpy.data.objects['lattice.LOW' if name == 'titanium' else name+'.LOW']
    if name == 'titanium':
        attrs = obj.data.color_attributes
        for dest, src in zip(attrs['Finish'].data, attrs['Titanium'].data, strict=True):
            dest.color = src.color
        obj.data.update()
    obj.hide_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges), name
    assert all(f.calc_area() > 1e-9 for f in bm.faces), name
    assert bm.calc_volume(signed=True) > 0
    tree = BVHTree.FromBMesh(bm)
    bm.faces.ensure_lookup_table()
    for a, b in tree.overlap(tree):
        assert not set(bm.faces[a].verts).isdisjoint(bm.faces[b].verts), name
    bm.free()
    obj.data.calc_loop_triangles()
    assert len(obj.data.loop_triangles) <= 4000
    obj.name = 'rim_finish'
    bpy.ops.export_scene.gltf(filepath=str(Path(folder)/(name+'.glb')), use_selection=True,
                              export_format='GLB', export_texcoords=False, export_animations=False,
                              export_vertex_color='ACTIVE', export_yup=True)
    obj.name = name+'.LOW'
    obj.select_set(False)
    # Blender stores float32, but the live preview compares the two-decimal PBR presets exactly.
    path = Path(folder)/(name+'.glb')
    data = path.read_bytes()
    end = 20 + int.from_bytes(data[12:16], 'little')
    doc = json.loads(data[20:end])
    assert len(doc['meshes']) == len(doc['meshes'][0]['primitives']) == len(doc['materials']) == 1
    primitive = doc['meshes'][0]['primitives'][0]
    assert 'COLOR_0' in primitive['attributes'] and 'indices' in primitive, name
    assert doc['accessors'][primitive['indices']]['count'] <= 3 * 4000, name
    # Validate the raw export before any geometry-only loader can omit textures.
    assert not doc.get('textures') and not doc.get('images'), name
    assert 'KHR_materials_clearcoat' not in doc.get('extensionsUsed', []), name
    assert not any(doc['materials'][0].get('emissiveFactor', [])), name
    pbr = doc['materials'][0]['pbrMetallicRoughness']
    for key in ('metallicFactor', 'roughnessFactor'):
        pbr[key] = round(pbr[key], 2)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    size = len(data)-end+20+len(header)
    path.write_bytes(data[:8] + struct.pack('<II', size, len(header)) + b'JSON' + header + data[end:])
