"""Import the exact live Canyon sign templates and placements into the review scene."""
import json
from pathlib import Path
from subprocess import run

import bpy


SOURCE = """
import {classicRoadRoute} from './src/classic-road-routes.ts';
import {canyonChevronPlacements,createCanyonChevronGeometry} from './src/canyon-chevrons.ts';
const templates=Object.fromEntries([-1,1].map(turn=>{
  const mesh=createCanyonChevronGeometry(turn);
  const result={xyz:Array.from(mesh.attributes.position.array),rgb:Array.from(mesh.attributes.color.array),
    faces:Array.from(mesh.index.array)};
  mesh.dispose();return [turn,result];
}));
console.log(JSON.stringify({templates,placements:canyonChevronPlacements(classicRoadRoute('canyon'))}));
"""


def canyon_chevron_preview(scene):
    root = Path(__file__).resolve().parents[2]
    result = run(["node", "--input-type=module", "-e", SOURCE], cwd=root,
                 text=True, capture_output=True, check=True)
    data = json.loads(result.stdout)
    material = bpy.data.materials.new("Canyon · amber chevron paint")
    material.diffuse_color = (.76, .41, .06, 1)
    material.use_nodes = True
    mat = material.node_tree
    tint = mat.nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "Tint"
    bsdf = mat.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .82
    mat.links.new(tint.outputs["Color"], bsdf.inputs["Base Color"])
    templates = {}
    for key, source in data["templates"].items():
        positions, indices, colors = source["xyz"], source["faces"], source["rgb"]
        direction = "right" if key == "1" else "left"
        template = bpy.data.meshes.new(f"Canyon chevron · {direction}")
        vertices = [(x, -z, y) for x, y, z in zip(positions[::3], positions[1::3], positions[2::3])]
        template.from_pydata(vertices, [], list(zip(indices[::3], indices[1::3], indices[2::3])))
        if template.validate():
            raise ValueError(f"Invalid Canyon {direction} sign")
        template.update()
        tint_points = template.color_attributes.new(name="Tint", type="FLOAT_COLOR", domain="POINT")
        tint_points.data.foreach_set("color", [c for rgb in zip(colors[::3], colors[1::3], colors[2::3])
                                              for c in (*rgb, 1)])
        template.materials.append(material)
        templates[int(key)] = template
    layer = bpy.data.collections.new("11 · Outer curve signs")
    scene.collection.children.link(layer)
    for row in data["placements"]:
        obj = bpy.data.objects.new(f"Chevron · {row['metres']:05d} m", templates[row["turn"]])
        layer.objects.link(obj)
        obj.location = (row["x"], -row["z"], row["y"])
        obj.rotation_euler.z = row["yaw"]
        obj["atlas_kind"], obj["race_station_m"], obj["turn"] = "chevron_preview", row["metres"], row["turn"]
