"""Editable fallback ground for the portable Canyon layout, not race geometry."""
import json
from math import hypot
from pathlib import Path
from subprocess import run

import bpy


LAYOUT = """
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {CANYON_RAVINE_CENTER,RAVINE_CROSS,RAVINE_ALONG,canyonRavineFrame} from './src/canyon-ravine.ts';
const route=classicRoadRoute('canyon'), begin=-60, end=10220, rows=[];
const rails=[-152,-108,-72,-46,-27,-13,0,13,27,46,72,108,152];
const focus=canyonRavineFrame(route,route.elevation(CANYON_RAVINE_CENTER));
for(let s=begin;s<=end;s=Math.min(end,s+16)){
  rows.push(rails.map(x=>{
    const [cx,cz]=route.point(s,x);
    const dx=cx-focus.x,dz=cz-focus.z;
    const across=(dx*focus.cos+dz*focus.sin)/RAVINE_CROSS;
    const along=(dx*focus.sin-dz*focus.cos)/RAVINE_ALONG;
    const grade=route.elevation(s)-6;
    const outer=Math.max(0,Math.min(1,(Math.hypot(across,along)-1.07)/.65));
    // Near the lip, the live backdrop is clamped at the authored ravine level.
    const floor=Math.min(grade,focus.ground);
    const height=floor+(grade-floor)*outer*outer*(3-2*outer);
    return [cx,-cz,height,s,x,across,along];
  }));
  if(s===end)break;
}
console.log(JSON.stringify({rows}));
"""


def distance_to_side(a, b):
    """Distance from the unit ellipse's transformed center to one segment."""
    x, y = a[5:7]
    dx, dy = b[5] - x, b[6] - y
    length2 = dx * dx + dy * dy
    t = max(0, min(1, -(x * dx + y * dy) / length2)) if length2 else 0
    return hypot(x + t * dx, y + t * dy)


def crosses_ravine(points):
    signed = [a[5] * b[6] - a[6] * b[5]
              for a, b in zip(points, points[1:] + points[:1])]
    if all(x >= 0 for x in signed) or all(x <= 0 for x in signed):
        return True
    return any(distance_to_side(a, b) <= 1.005
               for a, b in zip(points, points[1:] + points[:1]))


def canyon_ground_preview(scene):
    root = Path(__file__).resolve().parents[2]
    result = run(["node", "--input-type=module", "-e", LAYOUT], cwd=root,
                 text=True, capture_output=True, check=True)
    rows = json.loads(result.stdout)["rows"]
    width = len(rows[0])
    vertices = [item for row in rows for item in row]
    faces = []
    for row in range(len(rows) - 1):
        for lateral in range(width - 1):
            start = row * width + lateral
            face = (start, start + 1, start + width + 1, start + width)
            # Sample in the game's exact ellipse frame, not in station-relative metres.
            # Leave the modelled ravine, bridge piers and visible flight gap unobstructed.
            if not crosses_ravine([vertices[i] for i in face]):
                faces.append(face)

    name = "Canyon · editable ground preview"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([row[:3] for row in vertices], [], faces)
    if mesh.validate():
        raise ValueError("Invalid Canyon fallback preview topology")
    mesh.update()
    for name, column in (("RaceStationM", 3), ("CanyonLateralM", 4),
                         ("CanyonRavineAcross", 5), ("CanyonRavineAlong", 6)):
        values = mesh.attributes.new(name=name, type="FLOAT", domain="POINT")
        values.data.foreach_set("value", [row[column] for row in vertices])
    material = bpy.data.materials.new("Canyon · sandstone ground preview")
    material.diffuse_color = (.36, .227, .133, 1)
    material.use_nodes = True
    graph = material.node_tree
    surface = graph.nodes.get("Principled BSDF")
    surface.inputs["Roughness"].default_value = .96
    coordinates = graph.nodes.new("ShaderNodeTexCoord")
    coordinates.location = (-660, 160)
    noise = graph.nodes.new("ShaderNodeTexNoise")
    noise.location, noise.inputs["Scale"].default_value = (-465, 160), .075
    palette = graph.nodes.new("ShaderNodeValToRGB")
    palette.location = (-240, 160)
    palette.color_ramp.elements[0].color = (.245, .14, .082, 1)
    palette.color_ramp.elements[1].color = (.46, .282, .16, 1)
    graph.links.new(coordinates.outputs["Object"], noise.inputs["Vector"])
    graph.links.new(noise.outputs["Fac"], palette.inputs["Fac"])
    graph.links.new(palette.outputs["Color"], surface.inputs["Base Color"])
    mesh.materials.append(material)
    layers = bpy.data.collections.new("10 · Ground preview · visual only")
    scene.collection.children.link(layers)
    obj = bpy.data.objects.new("Canyon · editable ground preview", mesh)
    layers.objects.link(obj)
    obj["atlas_kind"], obj["visual_only"] = "fallback_terrain_preview", True
    obj["from_m"], obj["to_m"] = -60, 10220
    obj["source"] = "Native grade-following review proxy; runtime uses a moving backdrop."
