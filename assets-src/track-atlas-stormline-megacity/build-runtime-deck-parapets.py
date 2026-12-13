"""Copy the streamed service-deck parapets into editable world-positioned Blender chunks."""
import json
from pathlib import Path
from subprocess import run
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Scene} from 'three';
import {createStormlineRaceScene} from './src/stormline-megacity-race-scene.ts';
const scene=new Scene(), race=createStormlineRaceScene(scene), rows=[];
try{
  race.group.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('stormline:deck-parapet:'))return;
    const g=o.geometry;
    rows.push({key:o.parent.name,p:[...g.attributes.position.array],
      c:[...g.attributes.color.array],i:[...g.index.array]});
  });
}finally{race.dispose();}
console.log(JSON.stringify(rows));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/courses/stormline-deck-parapet.ts"
    material=bpy.data.materials.new("Stormline coated steel parapet")
    material.use_nodes=True
    shader=material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.76
    shader.inputs["Metallic"].default_value=.18
    color=material.node_tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name="AtlasColor"
    material.node_tree.links.new(color.outputs["Color"],shader.inputs["Base Color"])
    for row in rows:
        p,c,i=(row[k] for k in ("p","c","i"))
        points=list(zip(p[::3],[-z for z in p[2::3]],p[1::3]))
        anchor=points[0]
        mesh=bpy.data.meshes.new(row["key"])
        mesh.from_pydata([tuple(a-b for a,b in zip(v,anchor)) for v in points],[],
                         list(zip(i[::3],i[1::3],i[2::3])))
        assert not mesh.validate()
        mesh.update()
        ink=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for v,rgb in zip(ink.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            v.color=(*rgb,1)
        mesh.materials.append(material)
        obj=bpy.data.objects.new(row["key"],mesh)
        obj["runtime_parapet_key"]=row["key"]
        obj.location=anchor
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"stormline-runtime-deck-parapets.blend"),compress=True)
    print(f"{len(rows)} editable paired parapet chunks")


if __name__=="__main__":
    build()
