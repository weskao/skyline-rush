"""Export the three placed waterfall carriers and the shared cliff-lip mesh."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
code="""
import {Group,Matrix4} from 'three';
import {addSkyfallCascades} from './src/courses/skyfall-cascades.ts';
const group=new Group(),m=new Matrix4();
addSkyfallCascades(group);
group.updateMatrixWorld(true);
console.log(JSON.stringify(group.children.map(mesh=>{
 const g=mesh.geometry, c=g.getAttribute('color'), uv=g.getAttribute('uv');
 return {name:mesh.name,p:[...g.attributes.position.array],f:[...g.index.array],c:c?[...c.array]:null,
 uv:uv?[...uv.array]:null, transforms:mesh.isInstancedMesh ?
  Array.from({length:mesh.count},(_,i)=>{mesh.getMatrixAt(i,m);return m.toArray();}) : [mesh.matrixWorld.toArray()]};
})));
"""
def extract():
    return json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                        text=True,capture_output=True,check=True).stdout)


def main():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    inverse=basis.inverted()
    material=bpy.data.materials.new('Cliff-lip strata · runtime color')
    material.use_nodes=True
    shader=material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.98
    color=material.node_tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name='AtlasColor'
    material.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    water=bpy.data.materials.new('Water carrier · preview only')
    water.diffuse_color=(.18,.50,.64,1.0)

    for i,part in enumerate(data):
        name=f"{part['name']} {i+1}"
        p,f=part['p'],part['f']
        verts=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        triangles=list(zip(f[::3],f[1::3],f[2::3]))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(verts,[],triangles)
        if mesh.validate(verbose=True):
            raise ValueError(f'Unexpected change to the runtime mesh: {name}')
        mesh.update()
        assert (len(mesh.vertices),len(mesh.polygons))==(len(verts),len(triangles))
        if part['uv']:
            uvs=mesh.uv_layers.new(name='RuntimeUV')
            uv=part['uv']
            for loop in mesh.loops:
                uvs.data[loop.index].uv=uv[2*loop.vertex_index:2*loop.vertex_index+2]
        if part['c']:
            layer=mesh.color_attributes.new(name='AtlasColor',type='FLOAT_COLOR',domain='POINT')
            c=part['c']
            for vertex,rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3])):
                vertex.color=(*rgb,1)
        mesh.materials.append(material if part['c'] else water)
        for j,values in enumerate(part['transforms']):
            frame=bpy.data.objects.new(f'{name} · {j+1}',mesh)
            scene.collection.objects.link(frame)
            transform=Matrix(tuple(tuple(values[col*4+row] for col in range(4)) for row in range(4)))
            frame.matrix_world=basis@transform@inverse
    assert len(scene.objects)==6 and len(bpy.data.meshes)==4
    scene.unit_settings.system='METRIC'
    scene['runtime_source']='src/courses/skyfall-cascades.ts'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'skyfall-runtime-cascades.blend'),compress=True)
    print('3 water carriers with runtime UVs and 3 cliff lips sharing one mesh')


if __name__ == "__main__":
    main()
