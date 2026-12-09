"""Export the 14 exact Frostbite roadside anchor feet as individual editable hardware."""
import json
from pathlib import Path
from subprocess import run

import bpy

here = Path(__file__).resolve().parent
source = """
import {Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene()), rows=[];
race.group.traverse(obj=>{
  const g=obj.geometry, start=g?.userData.shoulderAnchorStart;
  if(start===undefined)return;
  for(const {station,position,offset} of g.userData.shoulderAnchors){
    const first=start+offset,last=first+16,faces=[];
    for(let i=0;i<g.index.count;i+=3){
      const row=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
      if(row.every(x=>x<first||x>=last))continue;
      if(row.some(x=>x<first||x>=last))throw Error('Anchor crosses another mesh');
      faces.push(row.map(x=>x-first));
    }
    rows.push({station,position,faces,xyz:[...g.attributes.position.array.slice(first*3,last*3)],
      rgb:[...g.attributes.color.array.slice(first*3,last*3)]});
  }
});
console.log(JSON.stringify(rows));
race.dispose();
"""
rows = json.loads(run(["node", "--input-type=module", "-e", source], cwd=here.parent.parent,
                      text=True, capture_output=True, check=True).stdout)
assert len(rows) == 14
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/courses/frostbite-shoulder-anchors.ts"
material = bpy.data.materials.new("Dark cast anchor · terrain palette")
material.use_nodes = True
shader = material.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .8
shader.inputs["Metallic"].default_value = .04
palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
palette.layer_name = "AtlasColor"
material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
for row in rows:
    x, y, z = row["position"]
    name = f'Ice shoulder mount · {row["station"] / 1000:.3f} km'
    mesh = bpy.data.meshes.new(name)
    p = row["xyz"]
    mesh.from_pydata([(a-x, z-c, b-y) for a,b,c in zip(p[::3],p[1::3],p[2::3])], [], row["faces"])
    assert not mesh.validate() and len(mesh.vertices) == 16 and len(mesh.polygons) == 20
    mesh.update()
    colors = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    c = row["rgb"]
    for output, rgb in zip(colors.data, zip(c[::3], c[1::3], c[2::3])):
        output.color = (*rgb, 1)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (x,-z,y)
    obj["anchor_station_m"] = row["station"]
    scene.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "frostbite-runtime-shoulder-anchors.blend"), compress=True)
print("14 editable Frostbite shoulder anchors, 224 vertices and 280 triangles")
