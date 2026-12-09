"""Export the race caldera wall and magma surface; no game assets are created."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
SOURCE = """
import {createVolcanicCrownChunk,VOLCANIC_CHUNK_METERS} from './src/courses/volcanic-crown-scene.ts';
import {volcanicEdgeLength} from './src/courses/volcanic-crown.ts';
const edge='ground-4';
const chunk=createVolcanicCrownChunk(edge,Math.floor(volcanicEdgeLength(edge)*.75/VOLCANIC_CHUNK_METERS),'high');
try{
  chunk.group.updateMatrixWorld(true);
  const data=['volcano-crater','crater-lava'].map(name=>{
    const o=chunk.group.getObjectByName(name),g=o.geometry;
    return {name,position:o.position.toArray(),points:[...g.attributes.position.array],indices:[...g.index.array],
      colors:g.attributes.color?[...g.attributes.color.array]:null,matrix:o.matrixWorld.toArray()};
  });
  console.log(JSON.stringify(data));
}finally{chunk.dispose();}
"""


def extract():
    return json.loads(run(["node", "--input-type=module", "-e", SOURCE], cwd=here.parent.parent,
                          capture_output=True, text=True, check=True).stdout)


def build():
    from mathutils import Matrix, Vector
    data = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = "METRIC"
    s["runtime_source"] = "src/courses/volcanic-crown-scene.ts"
    basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    for row in data:
        name, points, indices = (row[k] for k in ("name", "points", "indices"))
        matrix = Matrix([row["matrix"][i::4] for i in range(4)])
        offset = basis.to_3x3() @ Vector(row["position"])
        coords = [(basis @ matrix @ Vector((x,y,z,1))).to_3d() - offset for x,y,z
                  in zip(points[::3],points[1::3],points[2::3])]
        faces = list(zip(indices[::3],indices[1::3],indices[2::3]))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(coords, [], faces)
        assert not mesh.validate(), name
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        obj.location = offset
        obj["runtime_name"] = name
        s.collection.objects.link(obj)
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get("Principled BSDF")
        mesh.materials.append(mat)
        if row["colors"] is None:
            shader.inputs["Base Color"].default_value = (.45,.063,.01,1)
            shader.inputs["Emission Color"].default_value = (.78,.115,.012,1)
            shader.inputs["Emission Strength"].default_value = 1.5
            obj["static_preview_of"] = "Animated in-game crater magma shader"
            continue
        shader.inputs["Roughness"].default_value = .94
        colors = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
        raw = row["colors"]
        for vert, rgb in zip(colors.data, zip(raw[::3],raw[1::3],raw[2::3]), strict=True):
            vert.color = (*rgb,1)
        tint = mat.node_tree.nodes.new("ShaderNodeVertexColor")
        tint.layer_name = "AtlasColor"
        mat.node_tree.links.new(tint.outputs["Color"],shader.inputs["Base Color"])
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "volcanic-crown-runtime-crater.blend"),compress=True)
    print("Exported the exact race caldera and magma meshes.")


if __name__ == "__main__":
    build()
