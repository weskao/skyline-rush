"""Build all Frostbite ice bridges, cable/rail pieces and markers from race geometry."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE=BASIS.inverted()
SOURCE="""
import {Matrix4,Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
import {FROSTBITE_TRACK} from './src/courses/frostbite-race.ts';
const race=createFrostbiteRaceScene(new Scene()), guides=race.group.getObjectByName('shortcut-structures');
const identity=new Matrix4();
const grouped=FROSTBITE_TRACK.sections.filter(x=>x.type==='shortcut');
const pack=(o,section)=>{
  const m=o.material,g=o.geometry;
  return {key:section+'|'+o.name, section, name:o.name, xyz:[...g.attributes.position.array],
    index:[...g.index.array], material:{rgb:m.color.toArray(), glow:m.emissive.toArray(),
      intensity:m.emissiveIntensity, roughness:m.roughness, metalness:m.metalness, alpha:m.opacity},
    matrices:o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{
      o.getMatrixAt(i,identity);return identity.toArray();
    }):[o.matrix.toArray()]};
};
try{
  const sections=guides.children.flatMap((side,i)=>side.children.map(mesh=>pack(mesh,grouped[i].from)));
  const pylons=pack(race.group.getObjectByName('shortcut-pylons'),0);
  console.log(JSON.stringify([...sections,pylons]));
}finally{race.dispose();}
"""


def from_three(matrix):
    return BASIS@Matrix([matrix[i::4] for i in range(4)])@INVERSE


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          capture_output=True,text=True,check=True).stdout)


def material(name,values):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*values["rgb"],values["alpha"])
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=mat.diffuse_color
    shader.inputs["Emission Color"].default_value=(*values["glow"],1)
    for key,value in (("Alpha","alpha"),("Roughness","roughness"),("Metallic","metalness"),("Emission Strength","intensity")):
        shader.inputs[key].default_value=values[value]
    return mat


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/frostbite-race-scene.ts"
    sections,mats={},{}
    for row in rows:
        at,name=row["section"],row["name"]
        if at not in sections:
            group=bpy.data.collections.new(f"Shortcut at {at} m" if at else "Course warning pylons")
            scene.collection.children.link(group)
            sections[at]=group
        x,index=row["xyz"],row["index"]
        geom=bpy.data.meshes.new(f"{at:05d} · {name}")
        geom.from_pydata(list(zip(x[::3],[-z for z in x[2::3]],x[1::3])),[],
                         list(zip(index[::3],index[1::3],index[2::3])))
        assert not geom.validate(),row["key"]
        geom.update()
        values=row["material"]
        signature=json.dumps(values,sort_keys=True)
        if signature not in mats:
            mats[signature]=material(f"Frostbite · {name}",values)
        geom.materials.append(mats[signature])
        for i,transform in enumerate(row["matrices"]):
            obj=bpy.data.objects.new(f"{at:05d} · {name} · {i+1:03d}",geom)
            obj["runtime_key"],obj["runtime_instance"]=row["key"],i
            sections[at].objects.link(obj)
            obj.matrix_world=from_three(transform)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"frostbite-runtime-shortcuts.blend"),compress=True)
    print(f"Exported {sum(len(r['matrices']) for r in rows)} instances using {len(rows)} exact race meshes.")


if __name__=="__main__":
    build()
