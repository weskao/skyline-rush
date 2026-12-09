"""Export the low native marram blades already baked into the Coastal bank draw."""
from pathlib import Path
from subprocess import run
import json
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {coastalScrubGeometry} from './src/coastal-bay-scrub.ts';
import {SCENERY_CHUNK_METRES as span} from './src/world-tour-scenery.js';
const rows=[];
for(let from=0;from<10560;from+=span){
  const mesh=coastalScrubGeometry(from,from+span);
  if(mesh.points.length)rows.push({from,...mesh});
}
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
    scene["runtime_source"]="src/coastal-bay-scrub.ts"
    mat=bpy.data.materials.new("Coastal inland marram")
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.89
    shader.inputs["Metallic"].default_value=.035
    palette=nodes.new("ShaderNodeVertexColor")
    palette.layer_name="AtlasColor"
    mat.node_tree.links.new(palette.outputs["Color"],shader.inputs["Base Color"])
    for row in rows:
        name=f"Low dune scrub · {row['from']:05d} m"
        p,c=row["points"],row["col"]
        origin=(int(p[0]),int(-p[2]),0)
        verts=[(x-origin[0],-z-origin[1],y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
        faces=[(i,i+1,i+2) for i in range(0,len(verts),3)]
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(verts,[],faces)
        assert not mesh.validate(),name
        mesh.update()
        color=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for vert,rgb in zip(color.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
            vert.color=(*rgb,1)
        obj=bpy.data.objects.new(name,mesh)
        obj.location=origin
        obj["chunk_start_m"],obj["scrub_stations_m"]=row["from"],row["stations"]
        mesh.materials.append(mat)
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"coastal-runtime-bay-scrub.blend"),compress=True)
    print(f"Exported {sum(len(r['stations']) for r in rows)} clusters in {len(rows)} native route sections.")


if __name__=="__main__":
    build()
