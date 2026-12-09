"""Export the real Monsoon road, wet-film coordinates and visible shortcut decks."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
SOURCE = """
import {Scene} from 'three';
import {createMonsoonRuinsRaceScene} from './src/monsoon-ruins-race-scene.ts';
import {MONSOON_TRACK} from './src/courses/monsoon-ruins-race.ts';
import {MONSOON_RUINS_COURSE,MONSOON_RUNOUT} from './src/courses/monsoon-ruins.ts';
const race=createMonsoonRuinsRaceScene(new Scene()), end=MONSOON_RUINS_COURSE.length+MONSOON_RUNOUT;
const rows=[], tier=(o,kind,from,to)=>{
  const g=o.geometry,m=o.material;
  const unpack=name=>g.attributes[name]?Array.from(g.attributes[name].array):null;
  return {kind,from,to,points:unpack('position'),uv:unpack('uv'),faces:[...g.index.array],
    rgb:m.color.toArray(),roughness:m.roughness,metalness:m.metalness};
};
try{
  for(let from=0,i=0;from<end;from+=240,i++){
    const road=race.group.children[i].getObjectByName('monsoon-course-mud-road');
    rows.push(tier(road,'road',from,Math.min(from+240,end)));
  }
  const decks=race.group.children.filter(o=>o.name==='shortcut-deck');
  const plan=MONSOON_TRACK.sections.filter(x=>x.type==='shortcut'&&x.deck);
  if(plan.length!==decks.length) throw Error('Shortcut layout changed');
  decks.forEach((o,i)=>rows.push(tier(o,'solid_deck',plan[i].from,plan[i].to)));
}finally{race.dispose();}
console.log(JSON.stringify(rows));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE], cwd=HERE.parent.parent,
                          check=True, capture_output=True, text=True).stdout)


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/monsoon-ruins-race-scene.ts"
    scene["runtime_scope"]="Exact road/solid decks. Wet film, rain, and other translucent effects are runtime only."
    materials={}
    for row in rows:
        kind=row["kind"]
        if kind not in materials:
            label="Wet mud · static race base" if kind=="road" else "Monsoon flight deck"
            mat=bpy.data.materials.new(label)
            mat.diffuse_color=(*row["rgb"],1)
            mat.use_nodes=True
            node=mat.node_tree.nodes.get("Principled BSDF")
            node.inputs["Base Color"].default_value=mat.diffuse_color
            node.inputs["Roughness"].default_value=row["roughness"]
            node.inputs["Metallic"].default_value=row["metalness"]
            materials[kind]=mat
        name=f"Monsoon {kind} · {row['from']:05d}–{row['to']:05d} m"
        p, f = row["points"], row["faces"]
        origin=(int(p[0]),int(-p[2]),0)
        coords=[(x-origin[0],-z-origin[1],y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(coords,[],list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate(),name
        mesh.update()
        if row["uv"]:
            uv=mesh.uv_layers.new(name="RaceWetFilmUV")
            for loop in mesh.loops:
                i=loop.vertex_index*2
                uv.data[loop.index].uv=row["uv"][i:i+2]
        obj=bpy.data.objects.new(name,mesh)
        obj.location=origin
        obj["runtime_kind"],obj["runtime_from_m"],obj["runtime_to_m"]=kind,row["from"],row["to"]
        mesh.materials.append(materials[kind])
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"monsoon-runtime-pavement.blend"),compress=True)
    print(f"Exported {len(rows)} actual Monsoon road and solid-deck meshes.")


if __name__=="__main__":
    build()
