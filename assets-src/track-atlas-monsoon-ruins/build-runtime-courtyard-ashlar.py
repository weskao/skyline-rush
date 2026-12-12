"""Save the broken temple borders and right stair from their actual opaque terrain batches."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
SOURCE = """
import {Scene} from 'three';
import {createMonsoonRuinsRaceScene} from './src/monsoon-ruins-race-scene.ts';
const race=createMonsoonRuinsRaceScene(new Scene()), rows=[];
try{
  race.group.traverse(o=>{
    if(o.name!=='monsoon-jungle-river-valley-terrain')return;
    const g=o.geometry,c=o.material.color.toArray();
    for(const {station,firstVertex,vertices,firstFace,faces} of [...g.userData.courtyardAshlar??[],...g.userData.courtyardStairs??[]]){
      const points=[...g.attributes.position.array.slice(3*firstVertex,3*(firstVertex+vertices))];
      const colors=[...g.attributes.color.array.slice(3*firstVertex,3*(firstVertex+vertices))].map((x,i)=>x*c[i%3]);
      const indices=[...g.index.array.slice(3*firstFace,3*(firstFace+faces))].map(x=>x-firstVertex);
      if(indices.some(x=>x<0||x>=vertices))throw Error('Courtyard ranges reference non-courtyard geometry');
      rows.push({station,points,colors,indices});
    }
  });
}finally{race.dispose();}
console.log(JSON.stringify(rows.sort((a,b)=>a.station-b.station)));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE], cwd=HERE.parent.parent,
                          check=True,capture_output=True,text=True).stdout)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/courses/monsoon-courtyard-ashlar.ts and src/courses/monsoon-courtyard-stair.ts"
    paint=bpy.data.materials.new("Wet courtyard ashlar · runtime bank base")
    paint.use_nodes=True
    shader=paint.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.97
    node=paint.node_tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name="AtlasColor"
    paint.node_tree.links.new(node.outputs["Color"],shader.inputs["Base Color"])
    rows=extract()
    for row in rows:
        p,c,i=(row[k] for k in ("points","colors","indices"))
        kind="stair" if row["station"] == 5368 else "ashlar"
        name=f"Monsoon courtyard {kind} · {row['station']:04d} m"
        origin=(int(p[0]),int(-p[2]),0)
        model=bpy.data.meshes.new(name)
        model.from_pydata([(x-origin[0],-z-origin[1],y) for x,y,z in zip(p[::3],p[1::3],p[2::3])],
                          [],list(zip(i[::3],i[1::3],i[2::3])))
        assert not model.validate(),name
        model.update()
        layer=model.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for swatch,rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            swatch.color=(*rgb,1)
        model.materials.append(paint)
        obj=bpy.data.objects.new(name,model)
        obj["runtime_station_m"]=row["station"]
        obj.location=origin
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"monsoon-runtime-courtyard-ashlar.blend"),compress=True)
    print("Exported courtyard stone groups at", [r["station"] for r in rows])


if __name__=="__main__":
    build()
