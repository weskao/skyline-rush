"""Export Stormline's two solid decks and 25 warning pylons from the live scene."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Matrix4,Scene} from 'three';
import {STORMLINE_TRACK} from './src/courses/stormline-megacity-race.ts';
import {createStormlineRaceScene} from './src/stormline-megacity-race-scene.ts';
const race=createStormlineRaceScene(new Scene());
const spec=STORMLINE_TRACK.sections.filter(x=>x.type==='shortcut'&&x.deck);
const model=(o)=>{
  const g=o.geometry,m=o.material;
  return {points:[...g.attributes.position.array],indices:[...g.index.array],uv:[...g.attributes.uv.array],
    color:m.color.toArray(),emissive:m.emissive.toArray(),strength:m.emissiveIntensity,roughness:m.roughness,metal:m.metalness};
};
try {
  const decks=race.group.children.filter(o=>o.name==='shortcut-deck').map((o,i)=>({...model(o),from:spec[i].from,to:spec[i].to}));
  const batch=race.group.getObjectByName('shortcut-pylons'),matrix=new Matrix4();
  const pylons={...model(batch),instances:Array.from({length:batch.count},(_,i)=>{
    batch.getMatrixAt(i,matrix);return matrix.toArray();
  })};
  console.log(JSON.stringify({decks,pylons}));
}finally{race.dispose();}
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          capture_output=True,text=True,check=True).stdout)


def create_mesh(name,row):
    points,index,uv=(row[k] for k in ("points","indices","uv"))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(list(zip(points[::3],[-z for z in points[2::3]],points[1::3])),[],
                     list(zip(index[::3],index[1::3],index[2::3])))
    assert not mesh.validate(),name
    mesh.update()
    layer=mesh.uv_layers.new(name="RuntimeUV")
    for loop in mesh.loops:
        v=loop.vertex_index*2
        layer.data[loop.index].uv=uv[v:v+2]
    return mesh


def material(name,row):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.diffuse_color=(*row["color"],1)
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=mat.diffuse_color
    shader.inputs["Emission Color"].default_value=(*row["emissive"],1)
    for key,data in (("Emission Strength","strength"),("Roughness","roughness"),("Metallic","metal")):
        shader.inputs[key].default_value=row[data]
    return mat


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/stormline-megacity-race-scene.ts"
    deck_mat=material("Rain-dark deck · static race preview",data["decks"][0])
    for row in data["decks"]:
        name=f"Stormline solid deck · {row['from']}–{row['to']} m"
        mesh=create_mesh(name,row)
        mesh.materials.append(deck_mat)
        obj=bpy.data.objects.new(name,mesh)
        obj["runtime_kind"],obj["runtime_from"],obj["runtime_to"]="solid_deck",row["from"],row["to"]
        scene.collection.objects.link(obj)
    row=data["pylons"]
    mesh=create_mesh("Stormline warning pylon · shared",row)
    mesh.materials.append(material("Violet course warning · static race preview",row))
    basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    inverse=basis.inverted()
    for i,m in enumerate(row["instances"]):
        obj=bpy.data.objects.new(f"Stormline shortcut warning · {i+1:02d}",mesh)
        obj["runtime_kind"],obj["runtime_instance"]="warning_pylon",i
        scene.collection.objects.link(obj)
        obj.matrix_world=basis@Matrix([m[j::4] for j in range(4)])@inverse
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"stormline-runtime-shortcuts.blend"),compress=True)
    print(f"Exported {len(data['decks'])} race decks and {len(row['instances'])} linked warning pylons.")


if __name__=="__main__":
    build()
