"""Export the station shell instances drawn by the race, with their shared mesh."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
code = """
import {Matrix4,MeshStandardMaterial} from 'three';
import {createCosmicStationShell} from './src/cosmic-station-shell.ts';
const m=new MeshStandardMaterial(), r=new Matrix4(), instances=[];
let mesh;
for(let chunk=0;chunk<=28;chunk++){
  const g=createCosmicStationShell(chunk*120,(chunk+1)*120,false,m)?.children[0];
  if(!g)continue;
  mesh=g.geometry;
  for(let i=0;i<g.count;i++){
    g.getMatrixAt(i,r);
    instances.push({matrix:r.toArray(),chunk});
  }
  g.dispose();
}
console.log(JSON.stringify({instances, p:[...mesh.attributes.position.array],
 c:[...mesh.attributes.color.array], f:[...mesh.index.array]}));
"""
def extract():
    return json.loads(run(['node','--input-type=module','-e',code],cwd=here.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build():
    data = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p,c,f=(data[k] for k in ('p','c','f'))
    verts=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    triangles=list(zip(f[::3],f[1::3],f[2::3]))
    mesh=bpy.data.meshes.new('Cosmic station shell')
    mesh.from_pydata(verts,[],triangles)
    if mesh.validate(verbose=True):
        raise ValueError('Blender changed the runtime station shell mesh')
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
    for i,item in enumerate(data['instances']):
        values=item['matrix']
        transform=Matrix(tuple(tuple(values[column*4+row] for column in range(4)) for row in range(4)))
        frame=bpy.data.objects.new(f"Station shell · {item['chunk']*120:04d} m · {i+1:03d}",mesh)
        scene.collection.objects.link(frame)
        frame.matrix_world=basis @ transform @ inverse
    scene.unit_settings.system='METRIC'
    scene['runtime_source']='src/cosmic-station-shell.ts'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'cosmic-orbital-shell.blend'),compress=True)
    print(f'{len(scene.objects)} placed panels share {len(mesh.vertices)} runtime vertices')



if __name__ == "__main__":
    build()
