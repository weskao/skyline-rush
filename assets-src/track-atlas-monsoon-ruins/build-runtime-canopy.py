"""Export editable copies of the three shared Monsoon forest meshes."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {CylinderGeometry,IcosahedronGeometry} from 'three';
import {shapeMonsoonCanopy} from './src/courses/monsoon-canopy-shape.ts';
const parts = [
 ['trunk',new CylinderGeometry(.75,1.25,1,6),'#433e30'],
 ['canopy',new IcosahedronGeometry(1,1),'#313e39'],
 ['crown',new IcosahedronGeometry(1,0),'#244e36']
];
console.log(JSON.stringify(parts.map(([part,base,tint])=>{
 const g=shapeMonsoonCanopy(base,part);
 return {part,tint,p:[...g.getAttribute('position').array],c:[...g.getAttribute('color').array], n:[...g.getAttribute('normal').array],
  f:g.index ? [...g.index.array] : [...Array(g.getAttribute('position').count).keys()]};
})));
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", code],
                          cwd=here.parent.parent, text=True, capture_output=True, check=True).stdout)


def linear_tint(hex_code):
    tint = tuple(int(hex_code[k:k+2], 16) / 255 for k in (1, 3, 5))
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in tint)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    atlas = bpy.data.collections.new("Runtime canopy templates")
    scene.collection.children.link(atlas)
    for i, part in enumerate(extract()):
        name = f"Monsoon {part['part']}"
        p, c, f, n = (part[k] for k in ("p", "c", "f", "n"))
        tint = linear_tint(part["tint"])
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])], [],
                         list(zip(f[::3], f[1::3], f[2::3])))
        assert not mesh.validate()
        mesh.update()
        normals = [(x, -z, y) for x, y, z in zip(n[::3], n[1::3], n[2::3])]
        for face in mesh.polygons:
            face.use_smooth = True
        mesh.normals_split_custom_set([normals[loop.vertex_index] for loop in mesh.loops])
        data = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT").data
        for vertex, color in zip(data, zip(c[::3], c[1::3], c[2::3])):
            vertex.color = (*(x * t for x, t in zip(color, tint)), 1)
        mat = bpy.data.materials.new(name); mat.use_nodes = True
        nodes = mat.node_tree.nodes
        colors = nodes.new("ShaderNodeVertexColor"); colors.layer_name = "AtlasColor"
        shader = nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = .96
        mat.node_tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh); atlas.objects.link(obj)
        obj.location.x = 4 * i
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/courses/monsoon-canopy-shape.ts"
    scene["note"] = "Unit templates, not placement; trunk height and canopy scale are race instances."
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(here/"monsoon-runtime-canopy.blend"),compress=True)
    print("Editable wet rainforest templates:", [len(o.data.polygons) for o in atlas.objects])



if __name__=="__main__":
    build()
