"""Export only the continuous Alpine terrain, excluding separately authored landmarks."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
SOURCE = """
import { createSceneryKit, SCENERY_CHUNK_METRES as CHUNK } from './src/world-tour-scenery.js';
import { setAlpineSlopeMask } from './src/alpine-granite-relief.ts';
const kit = createSceneryKit(), parts = [];
for (let chunk=0;chunk<88;chunk++) {
  const group = kit.terrain('alpine',chunk,false,true,null,false,true);
  for (const [side,bank] of group.children.entries()) {
    const g=bank.geometry, base=g.userData.baseTerrainVertices, tint=bank.material.color.toArray();
    setAlpineSlopeMask(g);
    const vertices=Array.from(g.attributes.position.array.slice(0,base*3));
    const colors=Array.from(g.attributes.color.array.slice(0,base*3),(v,i)=>v*tint[i%3]);
    const mask=Array.from(g.attributes.alpineSlope.array.slice(0,base));
    const faces=[];
    for(let i=0;i<g.index.count;i+=3) {
      const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
      if (a<base && b<base && c<base) faces.push([a,b,c]);
    }
    parts.push({station:chunk*CHUNK,side,vertices,colors,mask,faces});
    g.dispose();
  }
}
kit.dispose();
console.log(JSON.stringify(parts));
"""
def extract():
    return json.loads(run(["node", "--input-type=module", "-e", SOURCE], cwd=HERE.parent.parent,
                           text=True, capture_output=True, check=True).stdout)


def build():
    parts = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    material = bpy.data.materials.new("Alpine banks · runtime colour and exposed rock")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .95
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "AtlasColor"
    mask = nodes.new("ShaderNodeAttribute")
    mask.attribute_name = "AtlasAlpineSlope"
    # A lightweight native preview; the game reproduces fine screen-space strata in its terrain shader.
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = .42
    coords = nodes.new("ShaderNodeNewGeometry")
    links.new(coords.outputs["Position"], noise.inputs["Vector"])
    weight = nodes.new("ShaderNodeMath")
    weight.operation = "MULTIPLY"
    weight.inputs[1].default_value = .26
    links.new(mask.outputs["Fac"], weight.inputs[0])
    mix = nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    links.new(weight.outputs[0], mix.inputs[0])
    links.new(color.outputs["Color"], mix.inputs[1])
    links.new(noise.outputs["Color"], mix.inputs[2])
    links.new(mix.outputs[0], bsdf.inputs["Base Color"])
    collections = []
    for label in ("Left","Right"):
        col = bpy.data.collections.new(f"{label} snow and granite slope")
        scene.collection.children.link(col)
        collections.append(col)
    for part in parts:
        side = part["side"]
        v,c = part["vertices"],part["colors"]
        points = list(zip(v[::3],[-n for n in v[2::3]],v[1::3]))
        origin = points[0]
        coords = [tuple(value-origin[i] for i,value in enumerate(p)) for p in points]
        name = f"Slope {'L' if side == 0 else 'R'} · {part['station']:05d} m"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(coords, [], part["faces"])
        assert not mesh.validate()
        mesh.update()
        mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        exposure = mesh.attributes.new(name="AtlasAlpineSlope",type="FLOAT",domain="POINT")
        # Adding the second attribute can invalidate the first layer handle.
        tint = mesh.color_attributes["AtlasColor"]
        for point,rgb in zip(tint.data,zip(c[::3],c[1::3],c[2::3])):
            point.color = (*rgb,1)
        for point,value in zip(exposure.data,part["mask"]):
            point.value = value
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name,mesh)
        obj.location = origin
        obj["race_station_m"] = part["station"]
        collections[side].objects.link(obj)
    assert len(parts) == 176 and all(len(collection.objects)==88 for collection in collections)
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/world-tour-scenery.js"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"alpine-runtime-slope-banks.blend"),compress=True)
    print(f"{len(parts)} editable slope banks with their race colors and rock mask")


if __name__ == "__main__":
    build()
