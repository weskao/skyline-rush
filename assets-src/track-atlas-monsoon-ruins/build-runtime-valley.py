"""Export Monsoon's continuous underlying banks without duplicating detail layers."""
import json
from pathlib import Path
from subprocess import run
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Scene} from 'three';
import {createMonsoonRuinsRaceScene} from './src/monsoon-ruins-race-scene.ts';
import {MONSOON_RUINS_COURSE,MONSOON_RUNOUT} from './src/courses/monsoon-ruins.ts';
const race=createMonsoonRuinsRaceScene(new Scene());
const end=MONSOON_RUINS_COURSE.length+MONSOON_RUNOUT, data=[];
try{
  for(let from=0,i=0;from<end;from+=240,i++){
    const to=Math.min(end,from+240), rows=Math.ceil((to-from)/15);
    const banks=race.group.children[i].children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
    if(banks.length!==2)throw Error('Invalid actual terrain at '+from);
    banks.forEach((m,side)=>{
      const n=(rows+1)*10, g=m.geometry, first=g.index.array.slice(0,rows*9*6);
      if([...first].some(i=>i>=n))throw Error('An authored prop entered the base terrain export');
      const rgb=m.material.color.toArray();
      data.push({side,from,to,points:[...g.attributes.position.array.slice(0,n*3)],
        colors:[...g.attributes.color.array.slice(0,n*3)].map((v,i)=>v*rgb[i%3]),faces:[...first]});
    });
  }
}finally{race.dispose();}
console.log(JSON.stringify(data));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/courses/monsoon-terrain-mesh.ts"
    scene["runtime_scope"]="Two base ground banks only; brushes, ruins, drains and gorge retain independent archives"
    mat=bpy.data.materials.new("Monsoon ground · baked race colours")
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.97
    tint=mat.node_tree.nodes.new("ShaderNodeVertexColor")
    tint.layer_name="AtlasColor"
    mat.node_tree.links.new(tint.outputs["Color"],shader.inputs["Base Color"])
    for row in rows:
        p,c,i=(row[k] for k in ("points","colors","faces"))
        label="left" if row["side"]==0 else "right"
        name=f"Monsoon base bank · {row['from']:05d} m · {label}"
        origin=(int(p[0]),int(-p[2]),0)
        coords=[(x-origin[0],-z-origin[1],y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(coords,[],list(zip(i[::3],i[1::3],i[2::3])))
        assert not mesh.validate(),name
        mesh.update()
        palette=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for vertex,rgb in zip(palette.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            vertex.color=(*rgb,1)
        obj=bpy.data.objects.new(name,mesh)
        obj.location=origin
        obj["runtime_from_m"],obj["runtime_to_m"],obj["runtime_side"]=row["from"],row["to"],row["side"]
        mesh.materials.append(mat)
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"monsoon-runtime-valley.blend"),compress=True)
    print(f"{len(rows)} native base bank meshes; {sum(len(row['faces'])//3 for row in rows)} faces.")


if __name__=="__main__":
    build()
