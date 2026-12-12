"""Run with Blender after rebuilding the position-accurate design scene."""
from bisect import bisect_left, bisect_right
import json
from subprocess import run
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(here / "canyon-route-layout.blend"))
scene = bpy.context.scene
assert scene.unit_settings.system == "METRIC"
assert scene["race_length_m"] == 10000
roads = sorted((obj for obj in scene.objects if obj.get("atlas_kind") == "road"), key=lambda obj: obj["from_m"])
assert [(road["from_m"], road["to_m"]) for road in roads] == [(-60, 3672), (3832, 10220)]
for road in roads:
    rows = road.data.attributes["RaceStationM"].data
    assert rows[0].value == road["from_m"] and rows[-1].value == road["to_m"]
    assert all(polygon.normal.z > .9 for polygon in road.data.polygons)
    for i in range(0, len(road.data.vertices), 2):
        a, b = road.data.vertices[i:i + 2]
        assert abs((b.co - a.co).length - 24) < .001
    for face in road.data.polygons:
        assert all(not 3672 < rows[i].value < 3832 for i in face.vertices)
asphalts = {road.data.materials[0] for road in roads}
assert len(asphalts) == 1
asphalt, = asphalts
assert asphalt.name == "Canyon asphalt · editable wheel wear"
tread = asphalt.node_tree.nodes.get("Wheel path mask")
assert tread and asphalt.node_tree.nodes.get("Route-aligned asphalt UV").uv_map == "AtlasCanyonAsphaltUV"
for road in roads:
    mesh = road.data
    uv = mesh.uv_layers["AtlasCanyonAsphaltUV"].uv
    assert len(uv) == len(mesh.loops)
    for loop in mesh.loops:
        u, v = uv[loop.index].vector
        assert u == loop.vertex_index % 2
        assert abs(v * 24 - mesh.attributes["RaceStationM"].data[loop.vertex_index].value) < .002
deck, = (obj for obj in scene.objects if obj.get("atlas_kind") == "air_deck")
assert deck.data.materials[0] != asphalt
assert (deck["from_m"], deck["to_m"]) == (5300, 5800)
assert abs((deck.data.vertices[1].co - deck.data.vertices[0].co).length - 6) < .001
assert sorted(obj["race_station_m"] for obj in scene.objects if obj.get("atlas_kind") == "station") == [0, 3400, 5200, 7550]
parts = [obj for obj in scene.objects if obj.get("atlas_kind") == "source_mesh"]
assert len(parts) == 808 and len({obj.data for obj in parts}) == 15
curbs = [obj for obj in parts if obj.get("source_file") == "canyon-runtime-hairpin-shoulder.blend"]
assert len(curbs) == 165 and len({obj.data for obj in curbs}) == 1
assert {obj["race_station_m"] for obj in curbs} == set(range(0,10000,60)) - {3720,3780}
assert len([obj for obj in curbs if 5200 <= obj["race_station_m"] < 7550]) == 39
assert "AtlasColor" in curbs[0].data.color_attributes
assert len(curbs[0].data.vertices) == 120 and len(curbs[0].data.polygons) == 68
schedule, frames = [], []
for road in roads:
    rows = road.data.attributes["RaceStationM"].data
    for i in range(0,len(rows),2):
        a,b=[road.matrix_world @ v.co for v in road.data.vertices[i:i+2]]
        schedule.append(rows[i].value)
        frames.append(((a+b)/2,(b-a).normalized()))
for curb in curbs:
    station = curb["race_station_m"]
    f = frames[bisect_left(schedule,station-8):bisect_right(schedule,station+9)]
    assert f
    for vertex in curb.data.vertices:
        point = curb.matrix_world @ vertex.co
        centre,across = min(f,key=lambda item:(point-item[0]).length_squared)
        assert abs((point-centre).dot(across)) > 11.94, (curb.name, tuple(point))
bridge, = (part for part in parts if "Deck fascia · runoff patina" in part.vertex_groups)
piers = [group for group in bridge.vertex_groups if group.name.startswith("Concrete pier · ")]
assert len(piers) == 4 and len(bridge.vertex_groups) == 5
def size(group):
    return sum(any(row.group == group.index and row.weight > .99 for row in vertex.groups)
               for vertex in bridge.data.vertices)
assert all(size(group) == 24 for group in piers)
assert size(bridge.vertex_groups["Deck fascia · runoff patina"]) == 96
def footprint(points):
    return tuple(max(co[i] for co in points)-min(co[i] for co in points) for i in (0,1))
for file,faces,floor,top in (
    ("canyon-runtime-entry-cut.blend",53,-.49,.49),
    ("canyon-runtime-landing-apron.blend",53,-.49,.49),
    ("canyon-runtime-mesa-sweep.blend",53,-.49,.49),
    ("canyon-runtime-escarpment.blend",80,-.11,.94),
):
    rocks={obj.data for obj in parts if obj.get("source_file")==file}
    assert len(rocks)==(1 if faces==80 else 3)
    for rock in rocks:
        assert len(rock.polygons)==faces
        base=footprint([v.co for v in rock.vertices if v.co.z<floor])
        plateau=footprint([v.co for v in rock.vertices if v.co.z>top])
        assert all(.58<w/b<.82 for w,b in zip(plateau,base))
apron_source = """
import {Matrix4,Scene} from 'three';
import {createClassicTrackScenery} from './src/classic-track-scenery.ts';
import {classicRoadRoute} from './src/classic-road-routes.ts';
const kit=createClassicTrackScenery(new Scene()), route=classicRoadRoute('canyon'), rows={}, pose=new Matrix4();
for(let station=4260;station<=5100;station+=60){
  kit.update('canyon',route,station,'low');kit.update('canyon',route,station,'medium');
  kit.groups.canyon.children.slice(0,3).forEach((mesh,i)=>{mesh.getMatrixAt(2,pose); rows[`${station}:${i}`]=pose.toArray();});
}
kit.dispose();console.log(JSON.stringify(rows));
"""
apron_expected = json.loads(run(["node","--input-type=module","-e",apron_source],
                                cwd=here.parent.parent,check=True,capture_output=True,text=True).stdout)
apron = [obj for obj in parts if obj.get("source_file") == "canyon-runtime-landing-apron.blend"]
assert len(apron) == len(apron_expected) == 45
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
for obj in apron:
    values=apron_expected[f"{obj['race_station_m']}:{obj.name.split('layer ')[-1]}"]
    expected=basis @ Matrix([values[i::4] for i in range(4)]) @ basis.inverted()
    assert max(abs(a-b) for left,right in zip(obj.matrix_world,expected) for a,b in zip(left,right)) < .001
print("Verified 45 linked Canyon apron matrices in three original rock layers.")
ground, = (obj for obj in scene.objects if obj.get("atlas_kind") == "fallback_terrain_preview")
assert ground["visual_only"] and ground["from_m"] == -60 and ground["to_m"] == 10220
data = ground.data
assert len(data.vertices) > 3000 and len(data.polygons) > 2500
assert all(face.normal.z > .25 for face in data.polygons)
stations = data.attributes["RaceStationM"].data
cross = data.attributes["CanyonLateralM"].data
assert min(a.value for a in stations) == -60 and max(a.value for a in stations) == 10220
assert max(a.value for a in cross) == 152
# No preview face may cover the exact projected ellipse of the missing crossing.
across = data.attributes["CanyonRavineAcross"].data
along = data.attributes["CanyonRavineAlong"].data
crosses = run_path(str(here / "canyon_ground_preview.py"))["crosses_ravine"]
for face in data.polygons:
    points = [(0, 0, 0, 0, 0, across[i].value, along[i].value) for i in face.vertices]
    assert not crosses(points)
assert ground.data.materials[0].name == "Canyon · sandstone ground preview"
chevrons = [obj for obj in scene.objects if obj.get("atlas_kind") == "chevron_preview"]
assert len(chevrons) == 9
assert len({obj.data for obj in chevrons}) == 2
assert sorted(obj["race_station_m"] for obj in chevrons) == [5208,5244,5280,5975,6015,6055,6810,6850,6890]
assert {obj["turn"] for obj in chevrons} == {-1,1}
assert all(len(obj.data.polygons) == 40 and "Tint" in obj.data.color_attributes for obj in chevrons)
assert not bpy.data.libraries, "Native review scene must be portable without external blend paths"
assert all(obj.matrix_world.translation.length < 15000 for obj in parts)
assert {"Layout overview", "Bridge gap inspection"} <= {obj.name for obj in scene.objects if obj.type == "CAMERA"}
print(f"{len(parts)} scenery objects reuse {len(set(obj.data for obj in parts))} meshes; mainline and gap validated")
