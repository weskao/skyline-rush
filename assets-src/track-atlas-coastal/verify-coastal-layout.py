"""Verify editable coastal terrain and modular seawall in the race frame."""
from collections import Counter
import json
from pathlib import Path
from runpy import run_path
from subprocess import run

import bpy
from mathutils import kdtree

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "coastal-route-layout.blend"))
scene = bpy.context.scene
road, = (obj for obj in scene.objects if obj.get("atlas_kind") == "road")
assert scene["race_length_m"] == 10000 and (road["from_m"], road["to_m"]) == (0, 10220)
branch, = (obj for obj in scene.objects if obj.get("atlas_kind") == "air_corridor")
assert (branch["from_m"], branch["to_m"]) == (4250, 4750)
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
lighthouse=[obj for obj in parts if obj.get("kind")=="coastal_keeper"]
sea_arch, = (obj for obj in parts if obj.get("kind")=="coastal_natural_arch")
slipway, = (obj for obj in parts if obj.get("kind")=="coastal_slipway")
landscape=[obj for obj in parts if obj not in lighthouse and obj not in (sea_arch, slipway)]
assert sea_arch["race_station_m"]==5060 and len(sea_arch.data.polygons)==164
arch_heights=[(sea_arch.matrix_world @ vertex.co).z for vertex in sea_arch.data.vertices]
assert min(arch_heights)<-33 and 9<max(arch_heights)<45
parapet = [obj for obj in landscape if obj.get("source_file") == "coastal-runtime-windward-parapet.blend"]
parapet_source = {s["start"]:s for s in run_path(str(here / "build-runtime-windward-parapet.py"))["extract"]()}
assert len(landscape) == 805 + len(parapet) and len({obj.data for obj in landscape}) == 278 + len(parapet)
assert len(parapet) == len(parapet_source) and 8 <= len(parapet) <= 11
for obj in parapet:
    section = parapet_source[obj["windward_parapet_chunk_m"]]
    ink = obj.data.color_attributes["AtlasColor"].data
    assert len(obj.data.vertices)*3 == len(section["points"]) == len(section["colors"])
    for i, vertex in enumerate(obj.data.vertices):
        point = obj.matrix_world @ vertex.co
        x,y,z = section["points"][3*i:3*i+3]
        assert max(abs(a-b) for a,b in zip(point,(x,-z,y))) < .001
        assert max(abs(a-b) for a,b in zip(ink[i].color[:3],section["colors"][3*i:3*i+3])) < 1e-6
    assert len(obj.data.polygons)*3 == len(section["faces"])
    assert all(tuple(f.vertices)==tuple(section["faces"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
assert len(lighthouse)==66 and {obj["race_station_m"] for obj in lighthouse}=={1630}
assert {obj["lift_m"] for obj in lighthouse}=={10.5}
assert len({obj.data.materials[0] for obj in lighthouse})==5
assert sum("atlas-balcony" in obj.name for obj in lighthouse)==12
assert sum("atlas-keeper-house" in obj.name for obj in lighthouse)==1
seawall = [obj for obj in parts if obj.get("source_file") == "coastal-runtime-seawall.blend"]
counts = Counter(obj["race_station_m"] for obj in seawall)
assert len(counts) == 24 and set(counts.values()) == {22} and len({obj.data for obj in seawall}) == 1
assert all(4700 <= station < 6650 for station in counts)
approach = bpy.data.collections["Lighthouse approach"]
assert len(approach.objects) == 12
inland_cape = [obj for obj in approach.objects if obj.name.endswith("inland")]
assert {int(obj.name.split(" · ")[1].split()[0]) for obj in inland_cape} == set(range(1200, 1920, 120))
cape = next(obj for obj in inland_cape if "01440" in obj.name)
palette = [tuple(vertex.color) for vertex in cape.data.color_attributes["AtlasColor"].data]
base = palette[0][:3]
assert all(max(abs(x-y) for x,y in zip(palette[i][:3],base)) < 1e-6 for i in range(0,cape["base_bank_vertices"],4))
ratios = [tuple(component / normal for component,normal in zip(color[:3],base)) for color in palette]
assert any(r/g > 1.2 for r,g,_ in ratios) and any(g>r and b<.62 for r,g,b in ratios)
banks = [obj for obj in landscape if obj.get("source_file") == "coastal-route-banks.blend"]
assert len(banks) == 176
nets = [obj for obj in banks if obj.get("inland_rockfall_net_stations")]
assert len(nets)==4 and all("inland" in obj.name for obj in nets)
assert {s for obj in nets for s in obj["inland_rockfall_net_stations"]}=={3132,3524,3932,4406}
assert all(len(obj.data.polygons)-60==204 for obj in nets)
ledges=[obj for obj in banks if obj.get("inland_windward_ledge_stations")]
assert len(ledges) == 11 and all("inland" in obj.name and obj not in nets for obj in ledges)
assert {s for obj in ledges for s in obj["inland_windward_ledge_stations"]} == {2970,3062,3310,3446,3652,3760,4035,4142,4265,4494,4599}
assert all(len(obj.data.polygons)==120 and len(obj.data.vertices)==obj["base_bank_vertices"]+180 for obj in ledges)
walls=[obj for obj in banks if obj.get("inland_retaining_wall_m")]
assert {obj["inland_retaining_wall_m"] for obj in walls}=={4920,5040,5520,5640,6240,6360,6480}
assert all(len(obj.data.polygons)==200 for obj in walls)
bank_stations = Counter(int(obj.name.split(" · ")[1].split()[0]) for obj in banks)
assert bank_stations == Counter({station: 2 for station in range(0, 10560, 120)})
# The finite near-seawall vertex palette must remain continuous at streamed boundaries.
by_station_side = {(int(obj.name.split(" · ")[1].split()[0]), obj.name.split(" · ")[-1]): obj for obj in banks}
for side in ("inland", "seaward"):
    for station in (*range(1080, 1920, 120), *range(4440, 6600, 120)):
        prev=by_station_side[station, side]
        curr=by_station_side[station + 120, side]
        a = prev.data.color_attributes["AtlasColor"].data
        b = curr.data.color_attributes["AtlasColor"].data
        for ring in range(4):
            assert max(abs(x - y) for x, y in zip(a[prev["base_bank_vertices"] - 4 + ring].color, b[ring].color)) < 1e-6
        if side=="inland" and station in (1440,1560):
            for ring in range(4):
                p=prev.matrix_world @ prev.data.vertices[len(a)-4+ring].co
                q=curr.matrix_world @ curr.data.vertices[curr["base_bank_vertices"]+ring].co
                assert (p-q).length < .001
                assert max(abs(x-y) for x,y in zip(a[len(a)-4+ring].color,b[curr["base_bank_vertices"]+ring].color)) < 1e-6
terrace=[obj for obj in inland_cape if len(obj.data.vertices)>obj["base_bank_vertices"]]
assert len(terrace)==3 and sum(len(obj.data.polygons)-60 for obj in terrace)==174

walkable_banks=[obj for obj in banks if obj.data.uv_layers.get("AtlasCoastalPath")]
assert len(walkable_banks)==30
for obj in walkable_banks:
    assert "seaward" in obj.name
    layer=obj.data.uv_layers["AtlasCoastalPath"]
    assert {round(loop.uv.y) for loop in layer.data}=={15,25,48,92}
    assert min(loop.uv.x for loop in layer.data)==int(obj.name.split(" · ")[1].split()[0])
    assert any(node.type=="UVMAP" and node.uv_map=="AtlasCoastalPath"
               for node in obj.data.materials[0].node_tree.nodes)
assert len(bpy.data.collections["02 · Segmented sea wall"].children) == 24
index = kdtree.KDTree(len(road.data.vertices) // 2)
for i in range(0, len(road.data.vertices), 2):
    a, b = road.data.vertices[i:i + 2]
    mid = road.matrix_world @ ((a.co + b.co) / 2)
    mid.z = 0
    index.insert(mid, i)
index.balance()
for obj in (item for item in seawall if "sheltered core" in item.name):
    p = obj.matrix_world.translation.copy()
    p.z = 0
    mid, i, _ = index.find(p)
    a, b = road.data.vertices[i:i + 2]
    side = b.co - a.co
    assert (p - mid).dot(side.normalized()) > 13
anchors = [obj for obj in parts if obj.get("source_file") == "coastal-runtime-headland-anchors.blend"]
assert len(anchors) == 10 and all(len(obj.data.polygons) == 36 for obj in anchors)
assert {obj.name.split(" · ")[1] for obj in anchors} == {f"{s:05d} m" for s in range(3024,4700,180)}
scrub = [obj for obj in parts if obj.get("source_file") == "coastal-runtime-bay-scrub.blend"]
assert len(scrub) == 29 and sum(len(obj["scrub_stations_m"]) for obj in scrub) == 70
assert all(len(obj.data.polygons) == len(obj["scrub_stations_m"]) * 21 for obj in scrub)
markers = [obj for obj in parts if obj.get("source_file") == "coastal-runtime-bay-posts.blend"]
assert len(markers) == 15 and sum(len(obj["marker_stations_m"]) for obj in markers) == 29
source = {row["from"]:row for row in run_path(str(here / "build-runtime-bay-scrub.py"))["extract"](True)}
for obj in markers:
    record = source[obj["chunk_start_m"]]
    assert list(obj["marker_stations_m"]) == [mark["s"] for mark in record["marks"]]
    assert len(obj.data.polygons) * 3 == len(record["faces"])
    for j,vertex in enumerate(obj.data.vertices):
        point = obj.matrix_world @ vertex.co
        x,y,z = record["points"][j*3:j*3+3]
        assert max(abs(a-b) for a,b in zip(point,(x,-z,y))) < .001
    assert all(tuple(f.vertices) == tuple(record["faces"][3*i:3*i+3]) for i,f in enumerate(obj.data.polygons))
tidal = [obj for obj in parts if obj.get("source_file") == "coastal-runtime-tidal-bluff.blend"]
assert len(tidal) == 14
assert sum(len(obj.data.polygons) for obj in tidal) == 560
tidal.sort(key=lambda obj:obj["offshore_bluff_station_m"])
# The first and last pieces taper back to the existing upper cliff; interiors reach below the sea.
assert all(min((obj.matrix_world @ v.co).z for v in obj.data.vertices)<-33 for obj in tidal[1:-1])
for a,b in zip(tidal,tidal[1:]):
    for offset in range(3):
        end=a.matrix_world @ a.data.vertices[len(a.data.vertices)-3+offset].co
        start=b.matrix_world @ b.data.vertices[offset].co
        assert (end-start).length<1e-3
assert slipway["race_station_m"]==6330
assert min((slipway.matrix_world @ v.co).z for v in slipway.data.vertices)<-33
runtime = r"""
import { createSceneryKit } from './src/world-tour-scenery.js';
import { coastalSlipway } from './src/coastal-slipway.ts';
const kit=createSceneryKit();
const unpacked=kit.terrain('coastal',52,false,false), high=kit.terrain('coastal',52,false,false,null,true);
const slab=coastalSlipway(6240,6360,11,unpacked.children[1].geometry.attributes.position.array);
const g=high.children[0].geometry, a=g.attributes;
const n=slab.points.length, first=a.position.count-n/3;
const indices=Array.from(g.index.array.slice(-slab.indices.length),i=>i-first);
const windward={};
for(let chunk=24;chunk<=39;chunk++){
  const geo=kit.terrain('coastal',chunk,false,false,null,true,true).children[0].geometry;
  const ledge=geo.userData.coastalWindwardLedges;
  const rail=geo.userData.coastalWindwardParapet;
  if(ledge)windward[ledge.stations[0]]={
    p:Array.from(geo.attributes.position.array.slice(ledge.first*3,rail?rail.first*3:undefined)),
    c:Array.from(geo.attributes.color.array.slice(ledge.first*3,rail?rail.first*3:undefined)),
    i:Array.from(geo.index.array.slice(ledge.firstIndex,rail?rail.firstIndex:undefined),n=>n-ledge.first),
  };
  geo.dispose();
}
console.log(JSON.stringify({indices,p:Array.from(a.position.array.slice(-n)),c:Array.from(a.color.array.slice(-n)),windward}));
kit.dispose();
"""
record=json.loads(run(["node","--input-type=module","-e",runtime],cwd=here.parent.parent,
                      text=True,capture_output=True,check=True).stdout)
assert len(slipway.data.vertices)*3==len(record["p"])
assert len(slipway.data.polygons)*3==len(record["indices"])
colors=slipway.data.color_attributes["AtlasColor"].data
for i, (v, rgb) in enumerate(zip(slipway.data.vertices,colors,strict=True)):
    x,y,z=record["p"][i*3:i*3+3]
    point=slipway.matrix_world @ v.co
    assert max(abs(a-b) for a,b in zip(point,(x,-z,y))) < .001
    assert max(abs(a-b) for a,b in zip(rgb.color[:3],record["c"][i*3:i*3+3]))<1e-6
assert all(tuple(f.vertices)==tuple(record["indices"][i*3:i*3+3])
           for i,f in enumerate(slipway.data.polygons))
assert len(record["windward"]) == len(ledges)
for obj in ledges:
    station, = obj["inland_windward_ledge_stations"]
    part = record["windward"][str(station)]
    count=len(part["p"])//3
    first=len(obj.data.vertices)-count
    original_polygon_count = len(obj.data.polygons) - len(part["i"])//3
    assert count==180 and first==obj["base_bank_vertices"] and original_polygon_count==60
    color_layer = obj.data.color_attributes["AtlasColor"].data
    for i in range(count):
        point = obj.matrix_world @ obj.data.vertices[first+i].co
        x,y,z = part["p"][3*i:3*i+3]
        assert max(abs(a-b) for a,b in zip(point,(x,-z,y))) < .001
        assert max(abs(a-b) for a,b in zip(color_layer[first+i].color[:3],part["c"][3*i:3*i+3]))<1e-6
    for i,face in enumerate(obj.data.polygons[original_polygon_count:]):
        assert tuple(v-first for v in face.vertices)==tuple(part["i"][3*i:3*i+3])
bay = [obj for obj in parts if obj.get("source_file") == "coastal-runtime-bay-bluff.blend"]
bay.sort(key=lambda obj: obj["offshore_bluff_station_m"])
source = run_path(str(here / "build-runtime-tidal-bluff.py"))["extract"](True)
assert len(bay) == len(source) == 33
assert [obj["offshore_bluff_station_m"] for obj in bay] == list(range(6600, 10560, 120))
assert sum(len(obj.data.polygons) for obj in bay) == 1320
for obj, section in zip(bay, source, strict=True):
    lip = by_station_side[obj["offshore_bluff_station_m"], "seaward"]
    ink = obj.data.color_attributes["AtlasColor"].data
    assert len(obj.data.vertices) == len(ink) == 33
    for i, vertex in enumerate(obj.data.vertices):
        current = obj.matrix_world @ vertex.co
        x,y,z = section["position"][3*i:3*i+3]
        assert max(abs(a-b) for a,b in zip(current,(x,-z,y))) < .001
        assert max(abs(a-b) for a,b in zip(ink[i].color[:3],section["color"][3*i:3*i+3])) < 1e-6
        if i%3==0:
            top = lip.matrix_world @ lip.data.vertices[i//3*4+3].co
            assert (top-current).length < .001
    assert all(tuple(f.vertices)==tuple(section["triangles"][i]) for i,f in enumerate(obj.data.polygons))
for a,b in zip(bay,bay[1:]):
    for k in range(3):
        end = a.matrix_world @ a.data.vertices[-3+k].co
        start = b.matrix_world @ b.data.vertices[k].co
        assert (end-start).length < .001
assert all(min((obj.matrix_world @ v.co).z for v in obj.data.vertices)<-33 for obj in bay[2:-2])
assert not bpy.data.libraries
print(
    f"{len(landscape)} landscape placements, {len({obj.data for obj in landscape})} editable meshes; "
    f"{len(parapet)} coastal storm-wall chunks and {sum(len(obj.data.polygons) for obj in parapet)} parapet triangles; "
    f"{len(ledges)} windward ledge sites, {len(bay)} sheltered rock-foot segments, "
    f"{len(lighthouse)} keeper compound parts and one matched coastal slipway"
)
