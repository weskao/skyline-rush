"""Export the native Coastal ground detail already baked into the bank draw."""
from pathlib import Path
from subprocess import run
import json
import sys
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {coastalScrubGeometry} from './src/coastal-bay-scrub.ts';
import {coastalBayPostGeometry} from './src/coastal-bay-posts.ts';
import {SCENERY_CHUNK_METRES as span} from './src/world-tour-scenery.js';
const rows=[], make=process.argv[1]==='posts'?coastalBayPostGeometry:coastalScrubGeometry;
for(let from=0;from<10560;from+=span){
  const mesh=make(from,from+span);
  if(mesh.points.length)rows.push({from,...mesh});
}
console.log(JSON.stringify(rows));
"""


def extract(posts=False):
    return json.loads(run(["node","--input-type=module","-e",SOURCE,"posts" if posts else "scrub"],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def build():
    posts = "--posts" in sys.argv
    rows=extract(posts)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/coastal-bay-posts.ts" if posts else "src/coastal-bay-scrub.ts"
    mat=bpy.data.materials.new("Coastal painted footpath markers" if posts else "Coastal inland marram")
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.89
    shader.inputs["Metallic"].default_value=.035
    palette=nodes.new("ShaderNodeVertexColor")
    palette.layer_name="AtlasColor"
    mat.node_tree.links.new(palette.outputs["Color"],shader.inputs["Base Color"])
    for row in rows:
        label = "Bay verge markers" if posts else "Low dune scrub"
        name=f"{label} · {row['from']:05d} m"
        p,c=row["points"],row["col"]
        origin=(int(p[0]),int(-p[2]),0)
        verts=[(x-origin[0],-z-origin[1],y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        idx = row.get("faces") if posts else list(range(len(verts)))
        faces=list(zip(idx[::3],idx[1::3],idx[2::3]))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(verts,[],faces)
        assert not mesh.validate(),name
        mesh.update()
        color=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for vert,rgb in zip(color.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            vert.color=(*rgb,1)
        obj=bpy.data.objects.new(name,mesh)
        obj.location=origin
        obj["chunk_start_m"]=row["from"]
        if posts: obj["marker_stations_m"]=[m["s"] for m in row["marks"]]
        else: obj["scrub_stations_m"]=row["stations"]
        mesh.materials.append(mat)
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    target = "coastal-runtime-bay-posts.blend" if posts else "coastal-runtime-bay-scrub.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/target),compress=True)
    print(f"Exported {sum(len(r['marks'] if posts else r['stations']) for r in rows)} elements in {len(rows)} native route sections.")


if __name__=="__main__":
    build()
