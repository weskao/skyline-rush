"""Export the 27 run-time entrance ruin groups: five engraved lintels, 22 with raised carving."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
SOURCE = """
import { dressMonsoonEntry } from './src/courses/monsoon-entry-dressing.ts';
import { appendMonsoonEntryRelief } from './src/courses/monsoon-entry-relief.ts';
const groups=[];
for(let station=184;station<2613;station+=92) {
  const side=station/92%2===0?-1:1, point=[],color=[],face=[];
  dressMonsoonEntry(station,station+1,side,point,color,face);
  const relief=appendMonsoonEntryRelief(station,station+1,side,point,color,face);
  if(point.length)groups.push({station,side,point,color,face,reliefFaces:relief[0]?.faces??0});
}
console.log(JSON.stringify(groups));
"""
data = json.loads(run(["node", "--input-type=module", "-e", SOURCE],
                      cwd=HERE.parent.parent, text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Rain-darkened stone, moss and foliage · atlas colours")
material.use_nodes = True
nodes, links = material.node_tree.nodes, material.node_tree.links
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .94
color = nodes.new("ShaderNodeVertexColor")
color.layer_name = "AtlasColor"
links.new(color.outputs["Color"], shader.inputs["Base Color"])
collections = {}
for key,label in ((False,"Weathered ruins"),(True,"Incised capstones")):
    collections[key] = bpy.data.collections.new(label)
    scene.collection.children.link(collections[key])
for group in data:
    points, colors = group["point"], group["color"]
    p = list(zip(points[::3],[-z for z in points[2::3]],points[1::3]))
    origin = p[0]
    xyz = [tuple(v-origin[i] for i,v in enumerate(vertex)) for vertex in p]
    f = group["face"]
    faces = list(zip(f[::3],f[1::3],f[2::3]))
    engraved = not group["reliefFaces"]  # a ruin has an incised capstone or raised carving
    station = group["station"]
    name = f"Entry {'lintel' if engraved else 'ruin'} · {station:04d} m"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(xyz,[],faces)
    assert not mesh.validate()
    mesh.update()
    palette = mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
    for marker,rgb in zip(palette.data,zip(colors[::3],colors[1::3],colors[2::3])):
        marker.color = (*rgb,1)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name,mesh)
    obj.location = origin
    obj["race_station_m"] = station
    obj["engraved"] = engraved
    obj["relief_triangles"] = group["reliefFaces"]
    collections[engraved].objects.link(obj)
assert len(data)==27 and len(collections[True].objects)==5
assert len(collections[False].objects)==22
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/monsoon-entry-dressing.ts, src/courses/monsoon-entry-relief.ts"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"monsoon-runtime-entry-ruins.blend"),compress=True)
print(f"{len(data)} editable entrance groups, five with recessed lintels and 22 with raised carving")
