"""Mirror the race's exact bronze-and-stone shelter mesh and civic street slots."""
import json
from pathlib import Path
from runpy import run_path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
matrix_for = run_path(str(HERE / "build-runtime-heritage-arcades.py"))["matrix_for"]
SOURCE = """
import { detailPlan } from './src/world-tour-scene.js';
import { useAuthoredStaticProp } from './src/world-tour-detail-plan.js';
import { createSceneryKit, terrainHeight } from './src/world-tour-scenery.js';
const kit=createSceneryKit(), rows=[];
try {
  const geometry=kit.build('taipei','bus-stop',1,true).children[0].geometry;
  for(let c=8;c<=14;c++)for(const item of detailPlan('taipei',c,'high',true,true)){
    if(item.kind!=='bus-stop'||!useAuthoredStaticProp('taipei',item,'high',true,()=>[]))continue;
    const group=kit.build('taipei',item.kind,item.size,true);
    kit.place(group,'taipei',item.distance,item.side*item.offset,
      terrainHeight('taipei',item.distance,item.side,item.offset),true);
    group.updateMatrixWorld(true);
    rows.push({s:item.distance,side:item.side,m:group.children[0].matrixWorld.toArray()});
  }
  console.log(JSON.stringify({rows,p:Array.from(geometry.attributes.position.array),
    c:Array.from(geometry.attributes.color.array),i:Array.from(geometry.index.array)}));
} finally {kit.dispose();}
"""


def extract():
    return json.loads(run(["node", "--input-type=module", "-e", SOURCE],
                          cwd=HERE.parent.parent, capture_output=True, text=True, check=True).stdout)


def build():
    data = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/taipei-traffic-light.ts"
    mesh = bpy.data.meshes.new("Shared civic boulevard shelter")
    p, c, i = (data[key] for key in ("p", "c", "i"))
    mesh.from_pydata(list(zip(p[::3], (-z for z in p[2::3]), p[1::3])),
                     [], list(zip(i[::3], i[1::3], i[2::3])))
    assert not mesh.validate()
    mesh.update()
    ink = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for vertex, rgb in zip(ink.data, zip(c[::3], c[1::3], c[2::3]), strict=True):
        vertex.color = (*rgb, 1)
    material = bpy.data.materials.new("Civic shelter bronze and stone")
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .89
    shader.inputs["Metallic"].default_value = .035
    entry = material.node_tree.nodes.new("ShaderNodeVertexColor")
    entry.layer_name = "AtlasColor"
    material.node_tree.links.new(entry.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(material)
    for row in data["rows"]:
        obj = bpy.data.objects.new(f"Civic shelter · {row['s']:.3f} m", mesh)
        obj["race_station_m"], obj["road_side"] = row["s"], row["side"]
        scene.collection.objects.link(obj)
        obj.matrix_world = matrix_for(row["m"])
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "taipei-runtime-office-shelters.blend"), compress=True)
    print(f"{len(data['rows'])} shelter placements share {len(mesh.polygons)} editable triangles.")


if __name__ == "__main__":
    build()
