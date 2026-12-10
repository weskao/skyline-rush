"""Export Taipei festival road barricades directly from the race mesh."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
code = """
import {createTaipeiMarketBarrierGeometry as create} from './src/taipei-market-barriers.ts';
const {geometry:g,segments}=create();
const {position,color}=g.attributes, f=g.index.array;
const parts=segments.map(({from,to,side,start,end})=>({
  from,to,side,p:[...position.array.slice(start*3,end*3)],c:[...color.array.slice(start*3,end*3)],
  i:[...f].filter(v=>v>=start&&v<end).map(v=>v-start),
}));
g.dispose();console.log(JSON.stringify(parts));
"""
def source():
    return json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                          capture_output=True, text=True, check=True).stdout)

def main():
    parts = source()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    m = bpy.data.materials.new("Taipei painted festival barricades")
    m.use_nodes = True
    nodes = m.node_tree.nodes
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "AtlasColor"
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .87
    m.node_tree.links.new(color.outputs["Color"],bsdf.inputs["Base Color"])
    for part in parts:
        p,c,f = (part[k] for k in ("p","c","i"))
        points = list(zip(p[::3],[-z for z in p[2::3]],p[1::3]))
        anchor = points[0]
        label = "L" if part["side"]<0 else "R"
        name = f"Festival barricade {label} · {part['from']:04d} m"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v-j for v,j in zip(point,anchor)) for point in points],[],
                         list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate()
        mesh.update()
        for j, value in enumerate(mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT").data):
            value.color = (*c[j*3:j*3+3],1)
        mesh.materials.append(m)
        obj = bpy.data.objects.new(name,mesh)
        obj.location=anchor
        obj["race_station_m"]=part["from"]
        scene.collection.objects.link(obj)
    scene["runtime_source"]="src/taipei-market-barriers.ts"
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/"taipei-runtime-market-barriers.blend"),compress=True)

if __name__ == "__main__":
    main()
