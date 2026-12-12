"""Export the exact open-deck utility supports with one linked module."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Matrix4,MeshStandardMaterial} from 'three';
import {createCosmicDockingRail} from './src/cosmic-docking-rail.ts';
const matrix=new Matrix4(), material=new MeshStandardMaterial();
let prototype;
const instances=[];
for(let from=0;from<10000;from+=120){
  const group=createCosmicDockingRail(from,from+120,false,material,true);
  if(!group)continue;
  const batches=group.children, mesh=group.getObjectByName('Cosmic open deck service spine');
  if(mesh){
    const g=mesh.geometry;
    prototype??={xyz:[...g.attributes.position.array],color:[...g.attributes.color.array],index:[...g.index.array]};
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      instances.push({station:mesh.userData.stationMetres[i],matrix:matrix.toArray()});
    }
  }
  batches.forEach(o=>o.isInstancedMesh&&o.dispose());
}
material.dispose();
console.log(JSON.stringify({prototype,instances}));
"""

BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE=BASIS.inverted()


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                        text=True,capture_output=True,check=True).stdout)


def matrix_for(a):
    return BASIS@Matrix([a[i::4] for i in range(4)])@INVERSE


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/cosmic-open-deck.ts"
    p,c,f=(data["prototype"][k] for k in ("xyz","color","index"))
    mesh=bpy.data.meshes.new("Cosmic open-deck service spine · shared")
    mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(f[::3],f[1::3],f[2::3])))
    assert not mesh.validate()
    mesh.update()
    mat=bpy.data.materials.new("Cosmic alloy and amber service plates")
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.89
    shader.inputs["Metallic"].default_value=.035
    source=mat.node_tree.nodes.new("ShaderNodeVertexColor")
    source.layer_name="AtlasColor"
    mat.node_tree.links.new(source.outputs["Color"],shader.inputs["Base Color"])
    colors=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
    for vert,rgb in zip(colors.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
        vert.color=(*rgb,1)
    mesh.materials.append(mat)
    for row in data["instances"]:
        obj=bpy.data.objects.new(f"Cosmic open service spine · {row['station']:05d} m",mesh)
        obj["race_station_m"]=row["station"]
        scene.collection.objects.link(obj)
        obj.matrix_world=matrix_for(row["matrix"])
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"cosmic-runtime-open-deck.blend"),compress=True)
    print(f"Exported {len(data['instances'])} race placements sharing one mesh.")


if __name__=="__main__":
    build()
