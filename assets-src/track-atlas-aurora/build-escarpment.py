"""Build the same normalized snow cliff template the Aurora game instances."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import { createAuroraShelfGeometry } from './src/aurora-escarpment.ts';
const g = createAuroraShelfGeometry();
console.log(JSON.stringify({
  points: [...g.attributes.position.array],
  colors: [...g.attributes.color.array],
  triangles: [...g.index.array],
}));
g.dispose();
"""


def extract():
    return json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    xyz, rgb, idx = (data[name] for name in ('points','colors','triangles'))
    verts = [(x,-z,y) for x,y,z in zip(xyz[::3],xyz[1::3],xyz[2::3])]
    faces = list(zip(idx[::3],idx[1::3],idx[2::3]))
    mesh = bpy.data.meshes.new('Aurora shelf · normalized runtime geometry')
    mesh.from_pydata(verts,[],faces)
    if mesh.validate(verbose=True):
        raise ValueError('Blender changed the Aurora shelf geometry')
    mesh.update()
    layer = mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for point,color in zip(layer.data,zip(rgb[::3],rgb[1::3],rgb[2::3])):
        point.color = (*color,1)
    object = bpy.data.objects.new('Aurora shelf · normalized runtime geometry',mesh)
    bpy.context.scene.collection.objects.link(object)
    material = bpy.data.materials.new('Aurora strata · bake')
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .96
    palette = material.node_tree.nodes.new('ShaderNodeVertexColor')
    palette.layer_name = 'AtlasColor'
    material.node_tree.links.new(palette.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(material)
    object['runtime_source'] = 'src/aurora-escarpment.ts'
    assert (len(mesh.vertices),len(mesh.polygons),len(layer.data)) == (len(verts),len(faces),len(verts))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'aurora-escarpment.blend'),compress=True)
    print(f'{len(mesh.vertices)} vertices, {len(mesh.polygons)} triangular faces, verified vertex colors')


if __name__ == "__main__":
    build()
