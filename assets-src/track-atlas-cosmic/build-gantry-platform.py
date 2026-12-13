"""Export the exterior ring platform from the exact finite race batch."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
code = """
import {Matrix4,MeshStandardMaterial} from 'three';
import {createCosmicGantryPlatform} from './src/cosmic-gantry-platform.ts';
const m=new MeshStandardMaterial(), g=createCosmicGantryPlatform(4200,4320,m), r=new Matrix4();
const instances = Array.from({length:g.count},(_,i)=>{g.getMatrixAt(i,r);return r.toArray();});
console.log(JSON.stringify({instances, p:[...g.geometry.attributes.position.array],
 c:[...g.geometry.attributes.color.array], f:[...g.geometry.index.array]}));
"""


def extract():
    return json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p,c,f=(data[k] for k in ('p','c','f'))
    verts=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    triangles=list(zip(f[::3],f[1::3],f[2::3]))
    mesh=bpy.data.meshes.new('Cosmic maintenance ring platform')
    mesh.from_pydata(verts,[],triangles)
    if mesh.validate(verbose=True):
        raise ValueError('Blender changed the runtime gantry platform mesh')
    mesh.update()
    assert len(mesh.vertices)==len(verts) and len(mesh.polygons)==len(triangles)
    colors=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
    for item,rgb in zip(colors.data,zip(c[::3],c[1::3],c[2::3])):
        item.color=(*rgb,1)
    mat=bpy.data.materials.new('Opaque alloy · baked panels')
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=.85
    palette=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    palette.layer_name='AtlasColor'
    mat.node_tree.links.new(palette.outputs['Color'],bsdf.inputs['Base Color'])
    mesh.materials.append(mat)
    basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    inverse=basis.inverted()
    scene=bpy.context.scene
    for i,values in enumerate(data['instances']):
        transform=Matrix(tuple(tuple(values[column*4+row] for column in range(4)) for row in range(4)))
        frame=bpy.data.objects.new(f'Ring platform · 4248 m · {i+1}',mesh)
        scene.collection.objects.link(frame)
        frame.matrix_world=basis @ transform @ inverse
    scene.unit_settings.system='METRIC'
    scene['runtime_source']='src/cosmic-gantry-platform.ts'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'cosmic-runtime-gantry-platform.blend'),compress=True)
    print(f'{len(scene.objects)} placed frames share {len(mesh.vertices)} runtime vertices')


if __name__ == "__main__":
    build()
