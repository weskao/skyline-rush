"""Save the entry fig roots, fallen entry slabs and far bank face from the exact terrain batch."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
# Each file holds the marked ranges of one or two parts of the merged bank mesh.
FILES = {
    "entry-fig": ("Wet fig buttresses", "monsoon-entry-fig.ts",
                  {"entryFigRoots": "Monsoon entry fig buttresses", "entryFigRunners": "Monsoon entry fig runners"}),
    "entry-slabs": ("Fallen entry slabs", "monsoon-entry-slabs.ts", {"entrySlabs": "Monsoon fallen entry slab"}),
    "bank-skirt": ("Far bank rock face", "monsoon-bank-skirt.ts", {"bankSkirt": "Monsoon far bank face"}),
}
SOURCE = """
import {Scene} from 'three';
import {createMonsoonRuinsRaceScene} from './src/monsoon-ruins-race-scene.ts';
const race=createMonsoonRuinsRaceScene(new Scene()), rows=[];
try{
  race.group.traverse(o=>{
    if(o.name!=='monsoon-jungle-river-valley-terrain')return;
    const g=o.geometry,c=o.material.color.toArray();
    for(const part of ['entryFigRoots','entryFigRunners','entrySlabs','bankSkirt'])
    for(const {station,firstVertex,vertices,firstFace,faces} of [g.userData[part]??[]].flat()){
      const points=[...g.attributes.position.array.slice(3*firstVertex,3*(firstVertex+vertices))];
      const colors=[...g.attributes.color.array.slice(3*firstVertex,3*(firstVertex+vertices))].map((x,i)=>x*c[i%3]);
      const face=firstFace+(station<240?18:0); // the start apron adds 18 faces ahead of the first chunk's accents
      const indices=[...g.index.array.slice(3*face,3*(face+faces))].map(x=>x-firstVertex);
      if(indices.some(x=>x<0||x>=vertices))throw Error(part+' range references other geometry');
      rows.push({part,station,points,colors,indices});
    }
  });
}finally{race.dispose();}
console.log(JSON.stringify(rows.sort((a,b)=>a.station-b.station)));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE], cwd=HERE.parent.parent,
                          check=True,capture_output=True,text=True).stdout)


def build(file, title, source, parts, rows):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]=f"src/courses/{source}"
    paint=bpy.data.materials.new(f"{title} · runtime bank base")
    paint.use_nodes=True
    shader=paint.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.97
    node=paint.node_tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name="AtlasColor"
    paint.node_tree.links.new(node.outputs["Color"],shader.inputs["Base Color"])
    for row in rows:
        p,c,i=(row[k] for k in ("points","colors","indices"))
        name=f"{parts[row['part']]} · {row['station']:04d} m"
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
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/f"monsoon-runtime-{file}.blend"),compress=True)
    print("Exported", file, [r["station"] for r in rows])


if __name__=="__main__":
    rows=extract()
    for file,(title,source,parts) in FILES.items():
        build(file,title,source,parts,[r for r in rows if r["part"] in parts])
