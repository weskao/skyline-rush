"""Export the exact runtime cable-stayed bridge as separately editable parts."""
import json
from pathlib import Path
from subprocess import run
import bpy

here = Path(__file__).resolve().parent
code = """
import {Color,Group} from 'three';
import {addSkyfallCableBridge} from './src/courses/skyfall-bridge-dressing.ts';
const group=new Group();
addSkyfallCableBridge(group,'midway-one',0,1000);
const part=group.children[0], mesh=part.geometry;
const points=Array.from(mesh.attributes.position.array);
const indices=Array.from(mesh.index.array), palette=mesh.attributes.color;
const pieces=[];
for(let v=0;v<mesh.attributes.position.count;v+=24){
  const faces=indices.slice(v/24*36,v/24*36+36).map(n=>n-v);
  if(faces.length!==36||faces.some(i=>i<0||i>=24))throw Error('Bridge topology is not on fixed box boundaries');
  const color=new Color(palette.getX(v),palette.getY(v),palette.getZ(v));
  pieces.push({points:points.slice(v*3,(v+24)*3),faces,color:color.toArray(),paint:color.getHexString()});
}
console.log(JSON.stringify(pieces));
part.geometry.dispose();part.material.dispose();
"""
pieces = json.loads(run(["node", "--input-type=module", "-e", code], cwd=here.parent.parent,
                        text=True, capture_output=True, check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
names = {"687d88": "Deck steel", "354a54": "Stay cables",
         "a1aca9": "Pylons", "c6b181": "Anchor sockets"}
sections = {}
for piece in pieces:
    key = piece["paint"]
    if key not in sections:
        label = names[key]
        collection = bpy.data.collections.new(label)
        scene.collection.children.link(collection)
        material = bpy.data.materials.new(label)
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*piece["color"], 1.0)
        shader.inputs["Roughness"].default_value = .72
        shader.inputs["Metallic"].default_value = .25
        sections[key] = collection, material

    collection, material = sections[key]
    source, indices = (piece[k] for k in ("points", "faces"))
    world = [(x, -z, y) for x, y, z in zip(source[::3], source[1::3], source[2::3])]
    anchor = tuple(sum(vertex[axis] for vertex in world)/len(world) for axis in range(3))
    local = [tuple(vertex[axis]-anchor[axis] for axis in range(3)) for vertex in world]
    name = f"{collection.name} {len(collection.objects)+1:02d}"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(local, [], list(zip(indices[::3],indices[1::3],indices[2::3])))
    assert not mesh.validate(verbose=True)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = anchor
    obj.data.materials.append(material)
    collection.objects.link(obj)

assert len(scene.objects) == len(pieces) == 81
scene["runtime_source"] = "src/courses/skyfall-bridge-dressing.ts"
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "skyfall-runtime-cable-bridge.blend"), compress=True)
print({collection.name: len(collection.objects) for collection, _ in sections.values()})
