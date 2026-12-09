"""Export the four non-colliding Skyfall rings from their exact runtime transforms."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

here=Path(__file__).resolve().parent
source="""
import {Scene} from 'three';
import {createSkyfallWorld} from './src/courses/skyfall-world.ts';
const world=createSkyfallWorld(new Scene(),'high');
const markers=world.group.children.filter(o=>o.name.startsWith('Skyfall checkpoint marker'));
world.group.updateMatrixWorld(true);
const rings=markers.map(o=>o.children[0]),geometry=rings[0].geometry;
if(rings.length!==4||rings.some(r=>r.geometry!==geometry))throw Error('Unexpected runtime rings');
console.log(JSON.stringify({
 p:[...geometry.getAttribute('position').array],
 f:[...geometry.index.array],
 rings:rings.map(r=>({name:r.name,x:r.matrixWorld.toArray(),color:r.material.color.toArray()})),
}));
world.dispose();
"""
data=json.loads(run(["node","--input-type=module","-e",source],cwd=here.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
inverse=basis.inverted()
p,f=data["p"],data["f"]
geo=bpy.data.meshes.new("Shared raised checkpoint ring")
geo.from_pydata([(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])],[],list(zip(f[::3],f[1::3],f[2::3])))
assert not geo.validate()
geo.update()
shared_material={}
for ring in data["rings"]:
    color=tuple(ring["color"])
    if color not in shared_material:
        material=bpy.data.materials.new("Warm finish" if ring["name"].endswith("finish") else "Cyan check")
        material.diffuse_color=(*color,1)
        shared_material[color]=material
    obj=bpy.data.objects.new(ring["name"],geo)
    scene.collection.objects.link(obj)
    if not geo.materials:
        geo.materials.append(shared_material[color])
    obj.material_slots[0].link="OBJECT"
    obj.material_slots[0].material=shared_material[color]
    values=ring["x"]
    obj.matrix_world=basis @ Matrix(tuple(tuple(values[col*4+row] for col in range(4))
                                         for row in range(4))) @ inverse
assert len(scene.objects)==4 and len(bpy.data.meshes)==1
scene.unit_settings.system="METRIC"
scene["runtime_source"]="src/courses/skyfall-world.ts"
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/"skyfall-runtime-checkpoints.blend"),compress=True)
print("Four visually raised checkpoints share the exact mesh, without altering graph triggers")
