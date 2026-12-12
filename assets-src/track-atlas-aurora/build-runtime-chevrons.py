"""Export the two directional sign meshes and nine authored race placements."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
code = """
import { createAuroraChevronGeometry, auroraChevronPlacements } from './src/aurora-chevrons.ts';
import { classicRoadRoute } from './src/classic-road-routes.ts';
const placements=auroraChevronPlacements(classicRoadRoute('aurora'));
const shapes=[-1,1].map(turn=>{
  const g=createAuroraChevronGeometry(turn);
  const shape={turn,p:[...g.attributes.position.array],f:[...g.index.array],c:[...g.attributes.color.array]};
  g.dispose();return shape;
});
console.log(JSON.stringify({placements,shapes}));
"""

def source():
    return json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                          text=True, capture_output=True, check=True).stdout)

def main():
    data = source()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    material = bpy.data.materials.new("Storm amber chevrons")
    material.use_nodes = True
    node = material.node_tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name = "AtlasColor"
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .82
    material.node_tree.links.new(node.outputs["Color"],bsdf.inputs["Base Color"])
    meshes = {}
    for shape in data["shapes"]:
        p, f, c, turn = (shape[key] for key in ("p", "f", "c", "turn"))
        mesh = bpy.data.meshes.new(f"Aurora {turn:+d} chevron panel")
        mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])), [],
                         list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate()
        mesh.update()
        for i, item in enumerate(mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT").data):
            item.color=(*c[i*3:i*3+3],1)
        mesh.materials.append(material)
        meshes[turn]=mesh
    for p in data["placements"]:
        obj=bpy.data.objects.new(f"Snow bend chevron · {p['metres']} m",meshes[p["turn"]])
        obj.location=(p["x"],-p["z"],p["y"])
        obj.rotation_euler[2]=p["yaw"]
        obj["race_station_m"]=p["metres"]
        obj["turn"]=p["turn"]
        scene.collection.objects.link(obj)
    scene["runtime_source"]="src/aurora-chevrons.ts"
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/"aurora-runtime-chevrons.blend"),compress=True)

if __name__ == "__main__":
    main()
