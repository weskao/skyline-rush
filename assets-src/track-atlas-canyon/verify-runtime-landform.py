"""Compare Canyon's portable bridge, ravine and finish apron against the live game meshes."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
SOURCE = """
import { Scene, Vector3 } from 'three';
import { classicRoadRoute } from './src/classic-road-routes.ts';
import { createCanyonBridgeScenery } from './src/canyon-bridge-scenery.ts';
import { createCanyonFinishShelfGeometry } from './src/canyon-finish-shelf.ts';
const route = classicRoadRoute('canyon'), scene = new Scene();
const bridge = createCanyonBridgeScenery(scene);
bridge.update(route, 3750, new Vector3());
const g = scene.getObjectByName('Canyon broken bridge structure').geometry;
const apron = createCanyonFinishShelfGeometry(route, route.elevation);
function extract(geometry, from, to) {
  const p = geometry.attributes.position.array;
  const color = geometry.attributes.color.array;
  const faces = [];
  for (let i = 0; i < geometry.index.count; i += 3) {
    const indices = geometry.index.array.subarray(i, i + 3);
    const inside = [...indices].filter(v => v >= from && v < to).length;
    if (inside && inside !== 3) throw Error('stale archive split across a triangle');
    if (inside) faces.push([...indices].map(v => v - from));
  }
  return { positions: [...p.slice(from * 3, to * 3)],
    colors: [...color.slice(from * 3, to * 3)], faces };
}
const cut = g.userData.bridgeStructuralVertices;
console.log(JSON.stringify({
  'Broken bridge spans and piers': extract(g, 0, cut),
  'Ravine walls and floor': extract(g, cut, g.attributes.position.count),
  'Finish apron · 7.550–10.220 km': extract(apron, 0, apron.attributes.position.count),
}));
bridge.dispose();
apron.dispose();
"""
data = json.loads(run(["node", "--input-type=module", "-e", SOURCE],
                      cwd=HERE.parent.parent, text=True, capture_output=True, check=True).stdout)
archives = {"canyon-runtime-bridge-ravine.blend", "canyon-runtime-finish-shelf.blend"}
scene = bpy.context.scene
bpy.context.view_layer.update()
objects = [obj for obj in scene.objects if obj.get("source_file") in archives]
assert len(objects) == len(data) and {obj.name for obj in objects} == data.keys()
for obj in objects:
    reference = data[obj.name]
    mesh = obj.data
    p, colors, faces = (reference[k] for k in ("positions", "colors", "faces"))
    assert len(mesh.vertices) * 3 == len(p) and len(mesh.polygons) == len(faces), obj.name
    for vertex, (x, y, z) in zip(mesh.vertices, zip(p[::3], p[1::3], p[2::3]), strict=True):
        delta = (obj.matrix_world @ vertex.co - Vector((x, -z, y))).length
        assert delta < .002, (obj.name, vertex.index, delta)
    for face, want in zip(mesh.polygons, faces, strict=True):
        assert tuple(face.vertices) == tuple(want), (obj.name, face.index)
    for have, rgb in zip(mesh.color_attributes["AtlasColor"].data,
                         zip(colors[::3], colors[1::3], colors[2::3]), strict=True):
        assert (Vector(have.color) - Vector((*rgb, 1))).length < .00001, obj.name
print(f"Verified Canyon bridge, ravine and finish shelf ({sum(len(d['faces']) for d in data.values())} exact game faces).")
