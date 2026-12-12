"""Export independently editable Aurora lakeside rail sections from the race batch."""
import json
from pathlib import Path
from subprocess import run
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {createAuroraLakeRailGeometry} from './src/aurora-lake-rail.ts';
const {geometry:g,segments}=createAuroraLakeRailGeometry(classicRoadRoute('aurora'));
const {position,color}=g.attributes, indices=g.index.array;
const data=segments.map(({from,to,start,end})=>({from,to,
  p:[...position.array.slice(start*3,end*3)],c:[...color.array.slice(start*3,end*3)],
  f:[...indices].filter(v=>v>=start&&v<end).map(v=>v-start)}));
console.log(JSON.stringify(data));
g.dispose();
"""


def extract(source=SOURCE):
    return json.loads(run(["node","--input-type=module","-e",source],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build(source=SOURCE, prefix="Lake rail", archive="aurora-runtime-lake-rail.blend"):
    segments=extract(source)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/aurora-lake-rail.ts"
    material=bpy.data.materials.new("Cold steel and exposed brackets")
    material.use_nodes=True
    shader=material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.86
    shader.inputs["Metallic"].default_value=.09
    colors=material.node_tree.nodes.new("ShaderNodeVertexColor")
    colors.layer_name="AtlasColor"
    material.node_tree.links.new(colors.outputs["Color"],shader.inputs["Base Color"])
    for section in segments:
        p,c,f=(section[k] for k in ("p","c","f"))
        points=list(zip(p[::3],[-z for z in p[2::3]],p[1::3]))
        anchor=points[0]
        name=f"{prefix} · {section['from']:04d}–{section['to']:04d} m"
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v-a for v,a in zip(point,anchor)) for point in points],[],
                         list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate()
        mesh.update()
        ink=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for vertex,rgb in zip(ink.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            vertex.color=(*rgb,1)
        mesh.materials.append(material)
        obj=bpy.data.objects.new(name,mesh)
        obj["from_m"],obj["to_m"]=section["from"],section["to"]
        obj.location=anchor
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/archive),compress=True)
    print(f"Exported {len(segments)} sections in {archive}.")


if __name__=="__main__":
    build()
