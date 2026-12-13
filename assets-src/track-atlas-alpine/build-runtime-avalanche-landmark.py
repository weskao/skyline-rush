"""Mirror the actual Alpine avalanche landmark mesh and its finite-course placement."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
BASIS = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
INVERSE = BASIS.inverted()
SOURCE = """
import {Group, Matrix4, Vector3} from 'three';
import {trackFrame} from './src/track-paths.ts';
import {WORLD_THEMES} from './src/world-tour-themes.js';
import {makeWorldTourHero,placeWorldTourLandmarks} from './src/world-tour-landmark-placement.js';
const id='alpine', theme=WORLD_THEMES[id], entry=theme.landmarks.find(p=>p.kind==='mountain');
const root=new Group(), hero=makeWorldTourHero(id,entry,true,theme), basis=new Matrix4();
root.add(hero);
placeWorldTourLandmarks(root,id,(mesh,track,s,x,y)=>{
  const f=trackFrame(track,s,true);
  const right=new Vector3(...f.right), up=new Vector3(...f.up);
  mesh.position.copy(f.point).addScaledVector(right,x).addScaledVector(up,y);
  mesh.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,new Vector3(...f.forward).negate()));
},0,true);
root.updateMatrixWorld(true);
const [mesh]=hero.children,g=mesh.geometry;
console.log(JSON.stringify({p:[...g.attributes.position.array],colors:[...g.attributes.color.array],f:[...g.index.array],
  matrix:mesh.matrixWorld.toArray(),station:entry.at,side:entry.side,offset:entry.offset,
  roughness:mesh.material.roughness,metalness:mesh.material.metalness}));
"""


def extract():
    return json.loads(run(["node", "--input-type=module", "-e", SOURCE], cwd=HERE.parent.parent,
                          text=True, capture_output=True, check=True).stdout)


def matrix_for(values):
    return BASIS @ Matrix([values[i::4] for i in range(4)]) @ INVERSE


def build():
    data = extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/alpine-avalanche-landmark.ts"
    scene["runtime_shading"] = "Baked vertex colours; game-only fracture modulation is not baked into this file."
    mesh = bpy.data.meshes.new("Alpine avalanche — rock and snow")
    p, f = data["p"], data["f"]
    mesh.from_pydata([(x, -z, y) for x, y, z in zip(p[::3], p[1::3], p[2::3])], [],
                     list(zip(f[::3], f[1::3], f[2::3])))
    assert not mesh.validate(clean_customdata=False)
    mesh.update()
    color = mesh.color_attributes.new(name="AtlasColor", type="FLOAT_COLOR", domain="POINT")
    for i, vertex in enumerate(color.data):
        vertex.color = (*data["colors"][i*3:i*3+3], 1)
    coat = bpy.data.materials.new("Alpine granite with baked snow colours")
    coat.use_nodes = True
    shader = coat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = data["roughness"]
    shader.inputs["Metallic"].default_value = data["metalness"]
    attribute = coat.node_tree.nodes.new("ShaderNodeVertexColor")
    attribute.layer_name = color.name
    coat.node_tree.links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
    mesh.materials.append(coat)
    ridge = bpy.data.objects.new("Alpine avalanche ridge · visual only", mesh)
    scene.collection.objects.link(ridge)
    ridge.matrix_world = matrix_for(data["matrix"])
    ridge["race_station_m"], ridge["road_side"], ridge["offset_m"] = data["station"], data["side"], data["offset"]
    ridge["collision_role"] = "visual only"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "alpine-runtime-avalanche-landmark.blend"), compress=True)
    print(f"One editable Alpine avalanche crest: {len(mesh.vertices)} vertices / {len(mesh.polygons)} faces.")


if __name__ == "__main__":
    build()
