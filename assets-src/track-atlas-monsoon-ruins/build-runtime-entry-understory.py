"""Export leaf patches or retaining courses from the exact opaque entrance terrain batch."""
import json
import sys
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
    for(const {station,firstVertex,vertices,firstFace,faces} of g.userData[process.argv[1]]??[]){
      const points=[...g.attributes.position.array.slice(3*firstVertex,3*(firstVertex+vertices))];
      const colors=[...g.attributes.color.array.slice(3*firstVertex,3*(firstVertex+vertices))].map((x,i)=>x*c[i%3]);
      const indices=[...g.index.array.slice(3*firstFace,3*(firstFace+faces))].map(x=>x-firstVertex);
      if(indices.some(x=>x<0||x>=vertices))throw Error('Entrance detail range references base terrain');
      rows.push({station,points,colors,indices});
    }
  });
}finally{race.dispose();}
console.log(JSON.stringify(rows.sort((a,b)=>a.station-b.station)));
"""


def extract(group="entryUnderstory"):
    return json.loads(run(["node","--input-type=module","-e",SOURCE,group], cwd=HERE.parent.parent,
                          check=True,capture_output=True,text=True).stdout)


def build(walls=False, terminal=False):
    group, label, stem = ("entryRetainingWall", "Worn retaining stone", "entry-retaining-wall") if walls else (
        "entryUnderstory", "Wet broadleaf understory", "entry-understory")
    if terminal:
        group, label, stem = "terminalFoldedLeaf", "Terminal folded broadleaf", "terminal-understory"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    source_stem = "entry-understory" if terminal else stem
    scene["runtime_source"]=f"src/courses/monsoon-{source_stem}.ts"
    paint=bpy.data.materials.new(f"{label} · bank tint")
    paint.use_nodes=True
    shader=paint.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.97
    node=paint.node_tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name="AtlasColor"
    paint.node_tree.links.new(node.outputs["Color"],shader.inputs["Base Color"])
    rows=extract(group)
    expected = [12328,12330,12332,12383,12385,12387,12411,12413,12415] if terminal else (
        [1185,1222] if walls else [500,513,534,570,588,620,654,702])
    assert [r["station"] for r in rows] == expected
    for row in rows:
        p,c,i=(row[k] for k in ("points","colors","indices"))
        name=f"Monsoon {label} · {row['station']:04d} m"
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
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/f"monsoon-runtime-{stem}.blend"),compress=True)
    print(f"Exported {label} at", [r["station"] for r in rows])


if __name__=="__main__":
    build("--retaining-wall" in sys.argv, "--terminal-understory" in sys.argv)
