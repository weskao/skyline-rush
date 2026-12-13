"""Export exact Frostbite road ice and paint, including the visible finish runout."""
import json
from pathlib import Path
from subprocess import run
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene()), data=[];
try {
  race.group.traverse(o=>{
    if(o.name!=='race-road'&&o.name!=='road-paint')return;
    const g=o.geometry,m=o.material;
    const station=Number(o.parent.name.slice('frostbite-chunk-'.length));
    const packed=name=>g.attributes[name]?Array.from(g.attributes[name].array):null;
    data.push({kind:o.name,station,xyz:packed('position'),colors:packed('color'),
      faces:Array.from(g.index.array),rgb:m.color.toArray(),roughness:m.roughness,metalness:m.metalness});
  });
}finally{race.dispose();}
console.log(JSON.stringify(data));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          capture_output=True,text=True,check=True).stdout)


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/frostbite-race-scene.ts"
    groups={}
    for row in rows:
        kind=row["kind"]
        if kind not in groups:
            collection=bpy.data.collections.new(kind)
            scene.collection.children.link(collection)
            mat=bpy.data.materials.new("Compacted blue ice" if row["colors"] else "Pale road paint")
            mat.diffuse_color=(*row["rgb"],1)
            mat.use_nodes=True
            nodes=mat.node_tree.nodes
            shader=nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value=mat.diffuse_color
            if row["colors"] is not None:
                palette=nodes.new("ShaderNodeVertexColor")
                palette.layer_name="AtlasColor"
                mat.node_tree.links.new(palette.outputs["Color"],shader.inputs["Base Color"])
                shader.inputs["Roughness"].default_value=row["roughness"]
                shader.inputs["Metallic"].default_value=row["metalness"]
            groups[kind]=(collection,mat)
        collection,mat=groups[kind]
        xyz,c,faces=(row[k] for k in ("xyz","colors","faces"))
        name=f"{kind} · {row['station']:05d} m"
        anchor=(int(xyz[0]),int(-xyz[2]),0)
        points=[(x-anchor[0],-z-anchor[1],y) for x,y,z in zip(xyz[::3],xyz[1::3],xyz[2::3])]
        g=bpy.data.meshes.new(name)
        g.from_pydata(points,[],list(zip(faces[::3],faces[1::3],faces[2::3])))
        assert not g.validate(),name
        g.update()
        if c is not None:
            colors=g.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
            for vert,rgb in zip(colors.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
                vert.color=(*rgb,1)
        obj=bpy.data.objects.new(name,g)
        obj.location=anchor
        obj["runtime_kind"],obj["runtime_station_m"]=kind,row["station"]
        g.materials.append(mat)
        collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"frostbite-runtime-road.blend"),compress=True)
    print(f"Exported {len(rows)} exact road and marking meshes.")


if __name__=="__main__":
    build()
