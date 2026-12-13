"""Save the real, level Taipei river and its editable quay panels."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {createTaipeiRiverGeometry} from './src/taipei-riverbank.ts';
const {geometry:g,ranges}=createTaipeiRiverGeometry();
const indices=g.index.array, coords=g.attributes.position.array, colors=g.attributes.color.array;
const codes=g.attributes.riverCode.array;
const sections=[];
for(let s=0;s<ranges.length-1;s++){
  const faces=Array.from(indices.slice(ranges[s],ranges[s+1]));
  const first=Math.min(...faces), last=Math.max(...faces)+1;
  const vertices=Array.from(coords.slice(first*3,last*3));
  sections.push({s:codes[first*3],vertices,colors:Array.from(colors.slice(first*3,last*3)),
    codes:Array.from(codes.slice(first*3,last*3)),faces:faces.map(i=>i-first)});
}
g.dispose();
console.log(JSON.stringify(sections));
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code],
                               cwd=here.parent.parent, check=True, capture_output=True, text=True).stdout)


def build():
    sections = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    material = bpy.data.materials.new("Quay and river · static vertex color")
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .84
    shader.inputs["Metallic"].default_value = .06
    palette = material.node_tree.nodes.new("ShaderNodeVertexColor")
    palette.layer_name = "AtlasColor"
    material.node_tree.links.new(palette.outputs["Color"], shader.inputs["Base Color"])
    
    districts = {}
    for section in sections:
        start, points, faces, colors, codes = (section[key] for key in ("s", "vertices", "faces", "colors", "codes"))
        district = int(start // 500)
        if district not in districts:
            group = bpy.data.collections.new(f"Quay · {district*500}–{(district+1)*500} m")
            scene.collection.children.link(group)
            districts[district] = group
        name = f"Taipei quay and river · {int(start)} m"
        coords = [(x, -z, y) for x, y, z in zip(points[::3], points[1::3], points[2::3])]
        origin = coords[0]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(p[k]-origin[k] for k in range(3)) for p in coords], [],
                         list(zip(faces[::3], faces[1::3], faces[2::3])))
        assert not mesh.validate()
        mesh.update()
        atlas = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
        ripples = mesh.attributes.new(name="RiverCode", type="FLOAT_VECTOR", domain="POINT")
        for j, paint in enumerate(atlas.data):
            paint.color = (*colors[j*3:j*3+3], 1.0)
            ripples.data[j].vector = codes[j*3:j*3+3]
        obj = bpy.data.objects.new(name, mesh)
        obj.location = origin
        obj.data.materials.append(material)
        districts[district].objects.link(obj)
    
    assert len(sections) == len(scene.objects)
    scene["runtime_source"] = "src/taipei-riverbank.ts"
    scene.unit_settings.system = "METRIC"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "taipei-runtime-riverbank.blend"), compress=True)
    print(f"Saved {len(sections)} quay sections and {sum(len(o.data.polygons) for o in scene.objects)} triangles.")


if __name__ == "__main__":
    build()
