"""Export linked, world-positioned classic scenery directly from the race kit."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
presets = {
    "aurora": ("aurora",0,1990,[3],"Lake-facing rim","Aurora snow toe","Lake rim","aurora-runtime-lake-rim.blend",.90),
    "canyon": ("canyon",5220,7550,[3],"Hairpin guardrails","Canyon rail end","Hairpin curb","canyon-runtime-hairpin-shoulder.blend",.94),
    "canyon-mesa": ("canyon",7560,10160,[0,1,2],"Final mesa sweep","Canyon mesa strata","Mesa",
                    "canyon-runtime-mesa-sweep.blend",.94),
}
route_id, start, end, layers, group_name, model, label, filename, roughness = presets[track_id]
source = """
import { Matrix4, Scene } from 'three';
import { classicRoadRoute } from './src/classic-road-routes.ts';
import { createClassicTrackScenery } from './src/classic-track-scenery.ts';
const [id,start,end,layerList]=process.argv.slice(1);
const route=classicRoadRoute(id);
const scenery=createClassicTrackScenery(new Scene());
const temp=new Matrix4(), group=scenery.groups[id];
const pieces=JSON.parse(layerList).map(index=>{
  const mesh=group.children[index], g=mesh.geometry, tint=mesh.material.color.toArray();
  return {index,positions:[...g.attributes.position.array],triangles:[...g.index.array],
    colors:[...g.attributes.color.array].map((x,i)=>x*tint[i%3]),transforms:[]};
});
for(let distance=+start;distance<+end;distance+=60){
  // A tier change rebuilds the ring at the requested station, so index 2
  // is stable even when the previous camera position was adjacent.
  scenery.update(id,route,distance,'medium');
  scenery.update(id,route,distance,'low');
  for(const item of pieces){
    group.children[item.index].getMatrixAt(2,temp);
    if(temp.elements[13]<-800 || temp.elements.some(x=>!Number.isFinite(x)))throw Error('invalid station '+distance);
    item.transforms.push({distance,matrix:[...temp.elements]});
  }
}
scenery.dispose();
console.log(JSON.stringify(pieces));
"""
data = json.loads(run(["node", "--input-type=module", "-e", source, route_id, str(start), str(end),json.dumps(layers)], cwd=here.parent,
                      text=True, capture_output=True, check=True).stdout)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/classic-track-scenery.ts"
collection = bpy.data.collections.new(group_name)
scene.collection.children.link(collection)
A = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
material = bpy.data.materials.new(f"{model} · game colours")
material.use_nodes = True
nodes = material.node_tree.nodes
atlas = nodes.new("ShaderNodeVertexColor")
atlas.layer_name = "AtlasColor"
mat = nodes.get("Principled BSDF")
mat.inputs["Roughness"].default_value = roughness
material.node_tree.links.new(atlas.outputs["Color"],mat.inputs["Base Color"])
for piece in data:
    p, c, i = (piece[k] for k in ("positions", "colors", "triangles"))
    vertices = [(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    faces = list(zip(i[::3],i[1::3],i[2::3]))
    mesh = bpy.data.meshes.new(f"{model} · layer {piece['index']}")
    mesh.from_pydata(vertices,[],faces)
    if mesh.validate() or len(mesh.polygons)!=len(faces):
        raise ValueError("Native scenery changed during Blender import")
    mesh.update()
    layer = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for vert, rgb in zip(layer.data,zip(c[::3],c[1::3],c[2::3])):
        vert.color = (*rgb,1)
    mesh.materials.append(material)
    for row in piece["transforms"]:
        obj = bpy.data.objects.new(f"{label} · {row['distance']:04d} m · layer {piece['index']}", mesh)
        collection.objects.link(obj)
        values = row["matrix"]
        obj.matrix_world = A @ Matrix([values[i::4] for i in range(4)]) @ A.inverted()
        obj["race_station_m"] = row["distance"]

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / f"track-atlas-{route_id}" / filename), compress=True)
print(sum(len(piece["transforms"]) for piece in data), "linked placements;", len(data), "editable meshes")
