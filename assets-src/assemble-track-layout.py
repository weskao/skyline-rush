"""Assemble one portable review scene without adding any browser asset."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix, Quaternion, Vector

here = Path(__file__).resolve().parent / f"track-atlas-{track_id}"
source = """
import {Matrix4,Object3D,Scene,Vector3} from 'three';
import {WORLD_THEMES} from './src/world-tour-themes.js';
import {createAuroraEscarpment} from './src/aurora-escarpment.ts';
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {trackFrame,trackRunoutFrame} from './src/track-paths.ts';
import {routeLength,sampleRoute} from './src/course-route-frame.ts';
import {courseRoadGeometry} from './src/course-road-geometry.ts';
import {DUNE_TEMPEST_RACE as duneSpec} from './src/courses/dune-tempest-race.ts';
import {SKYFALL_ARCHIPELAGO_RACE as skyfallSpec} from './src/courses/skyfall-archipelago-race.ts';
import {PLAYABLE_COURSE_GRAPH as monsoon} from './src/courses/monsoon-ruins-runtime-adapter.ts';
import {PLAYABLE_COURSE_GRAPH as stormline} from './src/courses/stormline-megacity-runtime-adapter.ts';
import {PLAYABLE_COURSE_GRAPH as volcano} from './src/courses/volcanic-crown-runtime-adapter.ts';
import {CLASSIC_ROAD_STEP,CLASSIC_ROAD_HALF,classicRoadBoundaries} from './src/classic-road-render.ts';
import {roadRibbon,setRoadRow} from './src/geometry.ts';
import {SHORTCUT_HALF_WIDTH,SHORTCUT_TOLERANCE} from './src/road-falls.ts';
import {raceTrack} from './src/race-tracks.ts';
import {TRACK_DETAIL_STATIONS} from './src/track-detail-look.ts';
const id=process.argv[1], route=classicRoadRoute(id), track=raceTrack(id), step=CLASSIC_ROAD_STEP;
const framed=!route;
const gap=track.sections.find(s=>s.type==='gap'), shortcuts=track.sections.filter(s=>s.type==='shortcut');
const graph={'monsoon-ruins':monsoon,'stormline-megacity':stormline,'volcanic-crown':volcano}[id];
const graphSpec={'dune-tempest':duneSpec,'skyfall-archipelago':skyfallSpec}[id];
let cursor=0;
const legs=graphSpec?graphSpec.graph.groundRoute.map(edge=>{
  const length=routeLength(graphSpec.graph,edge), from=cursor;
  cursor+=length;
  return {edge,from,length};
}):[];
const boundaries=classicRoadBoundaries(track.sections);
const at=(distance,lane=0)=>{
  if (graphSpec) {
    const leg=legs.findLast(e=>distance>=e.from)??legs[0];
    const f=sampleRoute(graphSpec.graph,leg.edge,distance-leg.from);
    const p=f.point.map((x,i)=>x+f.right[i]*lane);
    return [p[0],-p[2],p[1]];
  }
  if (route) {
    const [x,z]=route.point(distance,lane);
    return [x,-z,route.elevation(distance)];
  }
  const {point,right}=trackFrame(id,distance,true);
  return [point.x+right[0]*lane,-point.z-right[2]*lane,point.y+right[1]*lane];
};
function ribbon(from,to,lane,width,dy,span=false,sampler=null) {
  const rows=[from];
  for(let nominal=Math.ceil(from/step)*step;nominal<to+step;nominal+=step){
    const d=boundaries.get(nominal)??nominal;
    if(d>rows.at(-1)&&d<to) rows.push(d);
  }
  rows.push(to);
  const mesh=roadRibbon(rows.length-1);
  const widths=rows.map(()=>width??CLASSIC_ROAD_HALF*2);
  rows.forEach((d,i)=>{
    const half=widths[i]/2;
    if (framed) {
      const {point,right,up}=sampler?sampler(d):d>track.length?trackRunoutFrame(id,d):trackFrame(id,d,true,span);
      for (const [side,offset] of [[0,lane-half],[1,lane+half]]) {
        mesh.attributes.position.setXYZ(i*2+side,point.x+right[0]*offset+up[0]*dy,
          point.y+right[1]*offset+up[1]*dy,point.z+right[2]*offset+up[2]*dy);
      }
    } else {
      const [x,minusZ,y]=at(d,lane);
      setRoadRow(mesh,i,x,-minusZ,d,0,half,route.heading(d),y+dy,route.pitch(d));
    }
  });
  const vertices=[...mesh.attributes.position.array], faces=[...mesh.index.array];
  mesh.dispose();
  return {from,to,rows,widths,vertices,faces};
}
const start=framed?0:-60;
let road=(gap?[[start,gap.from],[gap.to,track.length+220]]:[[start,track.length+220]])
  .map(([from,to])=>ribbon(from,to,0,null,0));
if (graph) {
  // The ground race is drawn edge by edge. Avoid a false twisting face where two edge tangents meet.
  let from=0, finalFrame, finalWidth;
  const combined={from,to:track.length+220,rows:[],widths:[],vertices:[],faces:[]};
  const append=r=>{
    const prefix=combined.vertices.length/3;
    combined.rows.push(...r.rows);combined.widths.push(...r.widths);combined.vertices.push(...r.vertices);
    combined.faces.push(...r.faces.map(i=>i+prefix));
  };
  for (const edgeId of graph.groundRoute) {
    const length=routeLength(graph,edgeId), start=from;
    finalWidth=graph.edges.find(edge=>edge.id===edgeId).width;
    const frame=d=>{
      const f=sampleRoute(graph,edgeId,d-start);
      return {...f,point:{x:f.point[0],y:f.point[1],z:f.point[2]}};
    };
    from+=length;
    append(ribbon(start,from,0,finalWidth,0,false,frame));
    finalFrame=frame(from);
  }
  const end=from, {point,forward}=finalFrame;
  append(ribbon(from,combined.to,0,finalWidth,0,false,d=>{
    const extra=d-end;
    return {...finalFrame,point:{x:point.x+extra*forward[0],y:point.y+extra*forward[1],z:point.z+extra*forward[2]}};
  }));
  road=[combined];
}
const flightGaps=[];
if (graphSpec) {
  const g=graphSpec.graph, main=new Set(g.groundRoute);
  road=[];
  function addPart(edge,from,to,kind) {
    if (to-from<.00001) return;
    const mesh=courseRoadGeometry(g,edge.id,{from,to,step:4});
    const vertices=[...mesh.attributes.position.array], faces=[...mesh.index.array];
    const n=vertices.length/6-1, rows=Array.from({length:n+1},(_,i)=>from+(to-from)*i/n);
    const widths=rows.map(s=>sampleRoute(g,edge.id,s).width);
    road.push({from,to,rows,widths,vertices,faces,kind,edge:edge.id});
    mesh.dispose();
  }
  for (const edge of g.edges) {
    const length=routeLength(g,edge.id), gaps=graphSpec.noRoad[edge.id]??[];
    let from=0;
    for (const [a,b] of gaps) {
      addPart(edge,from,a,'air_pad');
      const steps=Math.ceil((b-a)/15);
      const points=Array.from({length:steps+1},(_,i)=>{
        const f=sampleRoute(g,edge.id,a+(b-a)*i/steps);
        return [f.point[0],-f.point[2],f.point[1]];
      });
      flightGaps.push({edge:edge.id,from:a,to:b,points});
      from=b;
    }
    addPart(edge,from,length,gaps.length?'air_pad':main.has(edge.id)?'road':'alt_road');
  }
  const last=legs.at(-1), f=sampleRoute(g,last.edge,last.length), atEnd=last.from+last.length;
  const runoff=ribbon(atEnd,atEnd+220,0,f.width,0,false,d=>{
    const t=d-atEnd;
    const p=f.point.map((x,i)=>x+f.forward[i]*t);
    return {...f,point:{x:p[0],y:p[1],z:p[2]}};
  });
  road.push({...runoff,edge:'finish-runout',kind:'road'});
}
const decks=shortcuts.map(shortcut=>{
  const solid=!framed||shortcut.deck||shortcut.span;
  const top=solid?shortcut.altitude-SHORTCUT_TOLERANCE+(framed?0:.06):shortcut.altitude;
  return {...ribbon(shortcut.from,shortcut.to,shortcut.x,SHORTCUT_HALF_WIDTH*2,top,shortcut.span),
    kind:shortcut.span?'air_span':solid?'air_deck':'air_corridor'};
});
const stations=TRACK_DETAIL_STATIONS[id].map(([d])=>[d,at(d)]);
const placements=[];
if (id==='aurora') {
  const scene=new Scene(), shelf=createAuroraEscarpment(scene), transform=new Matrix4();
  for(let d=0;d<=track.length;d+=60) {
    shelf.update(route,d,'high');
    const mesh=scene.getObjectByName('Aurora snow-layered escarpment');
    mesh.getMatrixAt(Math.min(2,d/60),transform);
    placements.push({station:d,transform:transform.toArray()});
  }
  shelf.update(route,3450,'high');
  const mesh=scene.getObjectByName('Aurora snow-layered escarpment');
  if(mesh.count!==21)throw new Error('Missing the Aurora bend shoulder instance');
  mesh.getMatrixAt(mesh.count-1,transform);
  placements.push({station:3474,transform:transform.toArray()});
  shelf.dispose();
}
const [focusAt,focusSide,landmarkFiles,focusTarget]=process.argv.slice(2);
const landmarks=Object.entries(JSON.parse(landmarkFiles)).map(([file,kind])=>{
  const entry=WORLD_THEMES[id].landmarks.find(entry=>entry.kind===kind);
  const item=entry.detailedMount??entry;
  const {point,right,up,forward}=trackFrame(id,item.at,true), root=new Object3D();
  root.position.set(point.x,point.y,point.z).addScaledVector(new Vector3(...right),item.side*(item.offset||80)).addScaledVector(new Vector3(...up),item.rise||0);
  root.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(...right),new Vector3(...up),
    new Vector3(...forward).negate()));
  root.rotateY(-item.side*Math.PI*.5+(item.yaw||0));
  root.scale.setScalar(item.scale||1);
  root.updateMatrix();
  return {file,kind,station:item.at,transform:root.matrix.toArray()};
});
const focal=focusAt?Number(focusAt):gap?gap.from:track.sections.find(s=>s.type==='tunnel').from;
const side=focusSide?Number(focusSide):gap?0:19;
console.log(JSON.stringify({length:track.length,road,decks,stations,
  closeup:[at(focal-58,side),focusTarget?at(focal,Number(focusTarget)):at(focal+55,side)],placements,framed,landmarks,flightGaps}));
"""
argv = [track_id, str(globals().get("closeup_station", "")), str(globals().get("closeup_side", "")),
        json.dumps(globals().get("local_landmarks", {})), str(globals().get("closeup_target_side", ""))]
output = run(["node", "--input-type=module", "-e", source, *argv], cwd=here.parents[1],
             text=True, capture_output=True)
if output.returncode:
    raise RuntimeError(f"Unable to extract {track_id} race transforms: {output.stderr}")
data = json.loads(output.stdout)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = f"{title} · route layout"
scene.unit_settings.system = "METRIC"
scene["race_length_m"] = data["length"]
scene["atlas_scope"] = "Native review: runtime road coordinates, air deck footprint and authored scenery packs"
scene["not_bundled"] = "Live lighting, VFX, generic streaming props, traffic, colliders and cached landmark deployment"


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


basis = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
inverse = basis.inverted()


def race_transform(values):
    return basis @ Matrix([values[i::4] for i in range(4)]) @ inverse


geometry = collection("00 · Road surfaces and route guides")
anchors = {row["file"]: row for row in data["landmarks"]}
for label, filename in archives:
    path = here / filename
    group = collection(label)
    with bpy.data.libraries.load(str(path), link=False) as (archive, target):
        target.objects = list(archive.objects)
        target.collections = list(archive.collections)
    imported = [child for child in target.collections if child]
    nested = {child for parent in imported for child in parent.children}
    grouped = {obj for child in imported for obj in child.all_objects}
    for child in imported:
        if child not in nested:
            group.children.link(child)
    anchor = None
    if filename in anchors:
        item = anchors[filename]
        anchor = bpy.data.objects.new(f"{item['kind']} anchor · {item['station']:05d} m", None)
        group.objects.link(anchor)
        anchor.empty_display_type = "PLAIN_AXES"
        anchor["race_station_m"] = item["station"]
        anchor.matrix_world = race_transform(item["transform"])
    for obj in target.objects:
        if obj is None or obj.type != "MESH":
            raise ValueError(f"Unable to append editable source geometry: {path.name}")
        if obj not in grouped:
            group.objects.link(obj)
        if anchor is not None and not obj.parent:
            obj.parent = anchor
        obj["atlas_kind"] = "source_mesh"
        obj["source_file"] = path.name
        if "asset_preview" in globals():
            asset_preview(obj)

if data["placements"]:
    group = collection("03 · Escarpment placements")
    path = here / "aurora-escarpment.blend"
    with bpy.data.libraries.load(str(path), link=False) as (archive, target):
        target.meshes = list(archive.meshes)
    template, = target.meshes
    for row in data["placements"]:
        station, values = row["station"], row["transform"]
        obj = bpy.data.objects.new(f"Snow shelf · {station:05d} m", template)
        group.objects.link(obj)
        obj.matrix_world = race_transform(values)
        obj["atlas_kind"], obj["source_file"], obj["race_station_m"] = "source_mesh", path.name, station


def make_ribbon(name, item, kind, color):
    p, f = item["vertices"], item["faces"]
    verts = [(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])]
    origin = Vector(verts[0])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([Vector(v) - origin for v in verts], [], list(zip(f[::3], f[1::3], f[2::3])))
    if mesh.validate():
        raise ValueError(f"Unexpected invalid faces for {name}")
    mesh.update()
    points = mesh.attributes.new(name="RaceStationM", type="FLOAT", domain="POINT")
    points.data.foreach_set("value", [d for d in item["rows"] for _ in range(2)])
    width = mesh.attributes.new(name="RaceWidthM", type="FLOAT", domain="POINT")
    width.data.foreach_set("value", [d for d in item["widths"] for _ in range(2)])
    material = bpy.data.materials.get(kind)
    if material is None:
        material = bpy.data.materials.new(kind)
        material.diffuse_color = (*color, 1)
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = material.diffuse_color
        shader.inputs["Roughness"].default_value = .95
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = origin
    geometry.objects.link(obj)
    obj["atlas_kind"], obj["from_m"], obj["to_m"] = kind, item["from"], item["to"]
    return obj


for item in data["road"]:
    edge, kind = item.get("edge"), item.get("kind", "road")
    prefix, color = {"road": ("Mainline", (.21, .17, .13)), "alt_road": ("Alternate road", (.24, .21, .16)),
                     "air_pad": ("Flight takeoff or landing", (.34, .32, .27))}[kind]
    label = f"{prefix} · {item['from']:.1f}–{item['to']:.1f} m"
    obj = make_ribbon(f"{edge} · {label}" if edge else label, item, kind, color)
    if "road_preview" in globals():
        road_preview(obj)
    if edge:
        obj["edge_id"] = edge
if data["flightGaps"]:
    guides = collection("09 · Flight gaps · guides only, not surfaces")
    for item in data["flightGaps"]:
        name = f"{item['edge']} · open flight gap"
        curve = bpy.data.curves.new(name, "CURVE")
        curve.dimensions = "3D"
        spline = curve.splines.new("POLY")
        spline.points.add(len(item["points"])-1)
        for p, (x, y, z) in zip(spline.points, item["points"]):
            p.co = (x, y, z, 1)
        guide = bpy.data.objects.new(name, curve)
        guides.objects.link(guide)
        guide.hide_render = True
        guide["atlas_kind"], guide["edge_id"] = "air_gap", item["edge"]
        guide["from_m"], guide["to_m"] = item["from"], item["to"]
for item in data["decks"]:
    kind = item["kind"]
    label, color = {
        "air_corridor": ("Non-solid flight guide", (.26, .38, .49)),
        "air_deck": ("Shortcut deck footprint", (.36, .28, .13)),
        "air_span": ("Rift span footprint", (.33, .60, .72)),
    }[kind]
    obj = make_ribbon(f"{label} · {item['from']}–{item['to']} m", item, kind, color)
    if "deck_preview" in globals():
        deck_preview(obj)
for station, point in data["stations"]:
    mark = bpy.data.objects.new(f"Reference station · {station:05d} m", None)
    mark.location = point
    mark.empty_display_type, mark.empty_display_size = "ARROWS", 10
    mark["atlas_kind"], mark["race_station_m"] = "station", station
    geometry.objects.link(mark)

if "layout_preview" in globals():
    layout_preview(scene)

cameras = collection("08 · Review cameras")


def make_camera(name, eye, target, scale=None):
    camera = bpy.data.cameras.new(name)
    view = bpy.data.objects.new(name, camera)
    cameras.objects.link(view)
    view.location = eye
    view.rotation_euler = (Vector(target) - view.location).to_track_quat("-Z", "Y").to_euler()
    camera.clip_end = 22000
    if scale:
        camera.type, camera.ortho_scale = "ORTHO", scale
    else:
        camera.lens = 42
    return view


edges = [Vector(part["vertices"][i:i + 3]) for part in data["road"] for i in range(0, len(part["vertices"]), 3)]
x0, x1 = min(p.x for p in edges), max(p.x for p in edges)
y0, y1 = min(-p.z for p in edges), max(-p.z for p in edges)
mid = Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0))
scene.render.resolution_x = scene.render.resolution_y = 960
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = False
for layer in scene.view_layers:
    layer.cycles.use_denoising = False
scene.world = bpy.data.worlds.new("Neutral review fill")
scene.world.use_nodes = True
background = scene.world.node_tree.nodes.get("Background")
background.inputs[0].default_value = (.5, .62, .74, 1)
background.inputs[1].default_value = .45
light = bpy.data.lights.new("Review sunlight", "SUN")
light.energy = 2.8
sun = bpy.data.objects.new(light.name, light)
sun.rotation_euler = (.48, -.6, -.35)
cameras.objects.link(sun)
scene.camera = make_camera("Layout overview", mid + Vector((0, 0, 12500)), mid, 1.12 * max(x1 - x0, y1 - y0))
eye, target = (Vector(p) for p in data["closeup"])
if "closeup_target_side" in globals():
    closeup = make_camera(closeup_title, eye + Vector((0, 0, 12)), target + Vector((0, 0, 9)))
else:
    closeup = make_camera(closeup_title, eye + Vector((5, 14, 22)), target)
if "review_fill_energy" in globals():
    lamp = bpy.data.lights.new("Close-up working light", "POINT")
    lamp.energy = review_fill_energy
    lamp.shadow_soft_size = 1.5
    work_light = bpy.data.objects.new(lamp.name, lamp)
    work_light.location = closeup.location
    cameras.objects.link(work_light)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.clip_end = 22000
            space.region_3d.view_location = mid
            space.region_3d.view_rotation = Quaternion((1, 0, 0, 0))
            space.region_3d.view_perspective = "ORTHO"
            space.region_3d.view_distance = .92 * max(x1-x0, y1-y0)
            space.shading.color_type = "MATERIAL"

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / f"{track_id}-route-layout.blend"), compress=True)
