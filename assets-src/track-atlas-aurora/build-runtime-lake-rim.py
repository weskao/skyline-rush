"""Export all 34 native Aurora lake curb snowbanks as linked Blender objects."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
source = """
import { Matrix4, Scene } from 'three';
import { classicRoadRoute } from './src/classic-road-routes.ts';
import { createClassicTrackScenery } from './src/classic-track-scenery.ts';
const route=classicRoadRoute('aurora');
const scenery=createClassicTrackScenery(new Scene());
const bank=scenery.groups.aurora.children[3], g=bank.geometry, temp=new Matrix4();
const positions=[...g.attributes.position.array], triangles=[...g.index.array];
const tint=bank.material.color.toArray();
const colors=[...g.attributes.color.array].map((x,i)=>x*tint[i%3]);
const transforms=[];
for(let distance=0;distance<1990;distance+=60){
  // A tier change rebuilds the ring at the requested station, so index 2
  // is stable even when the previous camera position was adjacent.
  scenery.update('aurora',route,distance,'medium');
  scenery.update('aurora',route,distance,'low');
  bank.getMatrixAt(2,temp);
  if(temp.elements[13]<-800 || temp.elements.some(x=>!Number.isFinite(x)))throw Error('invalid bank at '+distance);
  transforms.push({distance,matrix:[...temp.elements]});
}
scenery.dispose();
console.log(JSON.stringify({positions,triangles,colors,transforms}));
"""
data = json.loads(run(["node", "--input-type=module", "-e", source], cwd=here.parent.parent,
                      text=True, capture_output=True, check=True).stdout)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/classic-track-scenery.ts"
collection = bpy.data.collections.new("Lake-facing rim · 0–1.990 km")
scene.collection.children.link(collection)
A = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
p, c, i = (data[k] for k in ("positions", "colors", "triangles"))
vertices = [(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
faces = list(zip(i[::3],i[1::3],i[2::3]))
mesh = bpy.data.meshes.new("Aurora snow toe · shared game mesh")
mesh.from_pydata(vertices,[],faces)
if mesh.validate() or len(mesh.polygons)!=len(faces):
    raise ValueError("Native lake rim changed during Blender import")
mesh.update()
layer = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
for vert, rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3])):
    vert.color = (*rgb,1)
material = bpy.data.materials.new("Aurora lake curb · game colours")
material.use_nodes = True
nodes = material.node_tree.nodes
atlas = nodes.new("ShaderNodeVertexColor")
atlas.layer_name = "AtlasColor"
mat = nodes.get("Principled BSDF")
mat.inputs["Roughness"].default_value = .90
material.node_tree.links.new(atlas.outputs["Color"],mat.inputs["Base Color"])
mesh.materials.append(material)

for row in data["transforms"]:
    obj = bpy.data.objects.new(f"Lake rim · {row['distance']:04d} m", mesh)
    collection.objects.link(obj)
    values = row["matrix"]
    obj.matrix_world = A @ Matrix([values[i::4] for i in range(4)]) @ A.inverted()
    obj["race_station_m"] = row["distance"]

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "aurora-runtime-lake-rim.blend"), compress=True)
print(f"{len(data['transforms'])} linked banks; {len(faces)} shared triangles")
