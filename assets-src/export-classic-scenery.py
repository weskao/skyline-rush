"""Export linked, world-positioned classic scenery directly from the race kit."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
presets = {
    "aurora-runout": ("aurora",10020,10220,[3],"Finish runoff markers","Aurora snow toe",
                      "Runout marker","aurora-runtime-runout-markers.blend",.90),
    "aurora": ("aurora",0,1990,[3],"Lake-facing rim","Aurora snow toe","Lake rim","aurora-runtime-lake-rim.blend",.90),
    "aurora-snowbanks": ("aurora",2040,10020,[3],"Middle route roadside snow","Aurora snow toe",
                         "Snowbank","aurora-runtime-snowbanks.blend",.90),
    "canyon": ("canyon",0,10000,[3],"Canyon curb furniture","Canyon rail end","Curb","canyon-runtime-hairpin-shoulder.blend",.94),
    "canyon-apron": ("canyon",4260,5101,[0,1,2],"Bridge landing shelves","Canyon landing strata","Apron",
                     "canyon-runtime-landing-apron.blend",.94),
    "canyon-mesa": ("canyon",7560,10160,[0,1,2],"Final mesa sweep","Canyon mesa strata","Mesa",
                    "canyon-runtime-mesa-sweep.blend",.94),
    "canyon-runoff": ("canyon",5226,7510,[0],"Hairpin runoff","Canyon stone outlet","Outlet",
                      "canyon-runtime-runoff.blend",.97),
    "canyon-entry": ("canyon",0,3400,[0,1,2],"Inland ledge and outboard talus","Canyon entry strata","Talus",
                     "canyon-runtime-entry-cut.blend",.94),
    "canyon-cliffs": ("canyon",0,10150,[0],"Layered sandstone escarpment","Canyon weathered sandstone","Cliff",
                      "canyon-runtime-escarpment.blend",.97),
    "canyon-scree": ("canyon",4142,5100,[0],"Fallen rock at the landing walls","Canyon fallen block","Block",
                     "canyon-runtime-scree.blend",.97),
}
route_id, start, end, layers, group_name, model, label, filename, roughness = presets[track_id]
source = """
import { Matrix4, Scene, Vector3 } from 'three';
import { classicRoadRoute } from './src/classic-road-routes.ts';
import { CLASSIC_ROAD_STEP, classicRoadBoundaries } from './src/classic-road-render.ts';
import { CANYON_LENGTH, CANYON_GAP } from './src/track-profile-road.ts';
import { raceTrack } from './src/race-tracks.ts';
import { createClassicTrackScenery } from './src/classic-track-scenery.ts';
import { createCanyonEscarpment } from './src/canyon-escarpment.ts';
import { canyonScree } from './src/canyon-scree.ts';
import { createCanyonRunoff, CANYON_RUNOFF_STEP } from './src/canyon-runoff.ts';
const [id,start,end,layerList,preset]=process.argv.slice(1);
const route=classicRoadRoute(id), scene=new Scene(), isScree=preset==='canyon-scree', isCliff=preset==='canyon-cliffs'||isScree, isRunoff=preset==='canyon-runoff';
const scenery=isCliff ? createCanyonEscarpment(scene) : isRunoff ? createCanyonRunoff(scene) : createClassicTrackScenery(scene);
const rooted=preset==='canyon-entry'||preset==='canyon-apron'||preset==='canyon-mesa';
if(rooted) scenery.update(id,route,+start,'medium');
// The authored Canyon archive matches the finite playable High form, including finish shelf contact.
if(isCliff) scenery.update(route,isScree ? +start : 0,'high','high',true);
if(isRunoff) scenery.update(route,+start,new Vector3());
const temp=new Matrix4(), children=isScree ? scene.children[0].children : isCliff||isRunoff ? scene.children : scenery.groups[id].children;
const curbRows=preset==='canyon' ? classicRoadBoundaries(raceTrack('canyon')?.sections ?? []) : null;
const pieces=JSON.parse(layerList).map(index=>{
  const mesh=children[index], g=mesh.geometry, tint=mesh.material.color.toArray();
  return {index,positions:[...g.attributes.position.array],triangles:[...g.index.array],
    colors:[...g.attributes.color.array].map((x,i)=>x*tint[i%3]),transforms:[]};
});
// The fallen blocks stand still in one batch, so each keeps its own index.
if(isScree) for(const [i,{metres,lane}] of canyonScree().entries()){
  children[0].getMatrixAt(i,temp);
  pieces[0].transforms.push({distance:Math.round(metres),side:` · ${i} ${lane<0 ? 'west' : 'east'}`,matrix:[...temp.elements]});
}
else for(let distance=+start;distance<+end;distance+=isCliff ? 75 : isRunoff ? CANYON_RUNOFF_STEP : 60){
  if(curbRows){
    const a=curbRows.get(distance)??distance;
    const b=curbRows.get(distance+CLASSIC_ROAD_STEP)??distance+CLASSIC_ROAD_STEP;
    if(a<0||b>CANYON_LENGTH||(a<CANYON_GAP.to&&b>CANYON_GAP.from))continue;
  }
  let slots=[2];
  if(isCliff){
    scenery.update(route,distance,'high','high',true);
    const slot=2*Math.min(2,Math.floor(distance/75));
    slots=[slot,slot+1]; // The rendered batch holds each bay's left and right.
  }else if(isRunoff){
    slots=[(distance-+start)/CANYON_RUNOFF_STEP];
  }else{
    // Rebuild the classic ring at this station so index 2 is stable.
    const tier=rooted ? 'medium' : 'low';
    scenery.update(id,route,distance,tier==='low' ? 'medium' : 'low');
    scenery.update(id,route,distance,tier);
  }
  for(const item of pieces) for(const [side,slot] of slots.entries()){
    children[item.index].getMatrixAt(slot,temp);
    // Buried sentinel means the actual race deliberately leaves a tunnel mouth clear.
    if(preset==='aurora-snowbanks' && temp.elements[13]<-800)continue;
    if(temp.elements[13]<-800 || temp.elements.some(x=>!Number.isFinite(x)))throw Error('invalid station '+distance);
    item.transforms.push({distance,side:isCliff ? (side ? ' · east' : ' · west') : '',matrix:[...temp.elements]});
  }
}
scenery.dispose();
console.log(JSON.stringify(pieces));
"""
data = json.loads(run(["node", "--input-type=module", "-e", source, route_id, str(start), str(end),json.dumps(layers),track_id], cwd=here.parent,
                      text=True, capture_output=True, check=True).stdout)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene["runtime_source"] = "src/canyon-escarpment.ts" if track_id == "canyon-cliffs" else "src/canyon-scree.ts" if track_id == "canyon-scree" else "src/canyon-runoff.ts" if track_id == "canyon-runoff" else "src/classic-track-scenery.ts"
collection = bpy.data.collections.new(group_name)
scene.collection.children.link(collection)
curb_sections = {}
if track_id == "canyon":
    for section in ("Approach and bridge banks", "Hairpin furniture", "Final mesa furniture"):
        group = bpy.data.collections.new(section)
        collection.children.link(group)
        curb_sections[section] = group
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
        obj = bpy.data.objects.new(f"{label} · {row['distance']:04d} m · layer {piece['index']}{row['side']}", mesh)
        if curb_sections:
            station = row["distance"]
            section = "Approach and bridge banks" if station < 5200 else "Hairpin furniture" if station < 7550 else "Final mesa furniture"
            curb_sections[section].objects.link(obj)
        else:
            collection.objects.link(obj)
        values = row["matrix"]
        obj.matrix_world = A @ Matrix([values[i::4] for i in range(4)]) @ A.inverted()
        obj["race_station_m"] = row["distance"]

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / f"track-atlas-{route_id}" / filename), compress=True)
print(sum(len(piece["transforms"]) for piece in data), "linked placements;", len(data), "editable meshes")
