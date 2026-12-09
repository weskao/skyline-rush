"""Save the shared Taipei boulevard palm and its exact race-side placements."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
code = """
import { detailPlan } from './src/world-tour-scene.js';
import { createSceneryKit, terrainHeight } from './src/world-tour-scenery.js';
const kit=createSceneryKit(), transforms=[];
const root=kit.build('taipei','boulevard-palm'), g=root.children[0].geometry;
for(let chunk=0;chunk<=14;chunk++){
  for(const item of detailPlan('taipei',chunk,'high')){
    if(item.kind!=='boulevard-palm')continue;
    const group=kit.build('taipei',item.kind,item.size);
    kit.place(group,'taipei',item.distance,item.side*item.offset,terrainHeight('taipei',item.distance,item.side,item.offset));
    group.updateMatrixWorld(true);
    transforms.push({s:item.distance,side:item.side,matrix:group.children[0].matrixWorld.toArray()});
  }
}
console.log(JSON.stringify({transforms,points:Array.from(g.attributes.position.array),
  indices:Array.from(g.index.array),colors:Array.from(g.attributes.color.array)}));
kit.dispose();
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                          text=True, capture_output=True, check=True).stdout)


def build():
    source = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mesh = bpy.data.meshes.new("Shared Taipei palm with arching fronds")
    points, faces, palette = (source[k] for k in ("points", "indices", "colors"))
    mesh.from_pydata([(x, -z, y) for x, y, z in zip(points[::3], points[1::3], points[2::3])],
                     [], list(zip(faces[::3], faces[1::3], faces[2::3])))
    assert not mesh.validate()
    mesh.update()
    for i, color in enumerate(mesh.color_attributes.new(
            name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data):
        color.color = (*palette[i*3:i*3+3], 1)
    material = bpy.data.materials.new("Taipei palm · trunk and canopy")
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .89
    ink = material.node_tree.nodes.new("ShaderNodeVertexColor")
    ink.layer_name = "AtlasColor"
    material.node_tree.links.new(ink.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(material)
    basis = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    inverse = basis.inverted()
    kerbs = {}
    for item in source["transforms"]:
        side = "Left pavement" if item["side"] < 0 else "Right pavement"
        if side not in kerbs:
            group = bpy.data.collections.new(side)
            scene.collection.children.link(group)
            kerbs[side] = group
        transform = item["matrix"]
        world = Matrix(tuple(tuple(transform[c*4+r] for c in range(4)) for r in range(4)))
        obj = bpy.data.objects.new(f"Taipei boulevard palm · {item['s']:.1f} m", mesh)
        kerbs[side].objects.link(obj)
        obj.matrix_world = basis @ world @ inverse
    assert len(kerbs) == 1 and len(scene.objects) == len(source["transforms"])
    scene["runtime_source"] = "src/world-tour-boulevard.js"
    scene.unit_settings.system = "METRIC"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "taipei-runtime-boulevard-palms.blend"), compress=True)
    print(f"Saved {len(scene.objects)} boulevard palm placements, one mesh with {len(mesh.polygons)} triangles.")


if __name__=="__main__":
    build()
