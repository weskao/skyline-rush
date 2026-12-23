"""Build or reopen/verify the exact streamed Skyfall near cliffs with Blender."""
import json
import sys
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
SOURCE = "src/courses/skyfall-curved-cliff.ts"
TARGET = HERE / "skyfall-runtime-curved-cliffs.blend"
JS = """
import { Group, MeshStandardMaterial } from 'three';
import { addSkyfallCurvedCliff } from './src/courses/skyfall-curved-cliff.ts';
const material=new MeshStandardMaterial();
console.log(JSON.stringify([['approach',0],['approach',1],['approach',3],['b-ground',2],['b-ground',3],['midway-two',2],['c-ground',2],['c-ground',3],['c-ground',4],['descent',2],['descent',3]].map(([edge,chunk])=>{
  const group=new Group();
  addSkyfallCurvedCliff(group,edge,chunk*420,(chunk+1)*420,material);
  if(group.children.length!==1)throw new Error('each stretch owns exactly one editable mesh');
  const g=group.children[0].geometry;
  const row={edge,chunk,p:[...g.attributes.position.array],c:[...g.attributes.color.array],i:[...g.index.array]};
  g.dispose();
  return row;
})));
material.dispose();
"""
rows = json.loads(run(["node", "--input-type=module", "-e", JS],
                      cwd=HERE.parent.parent, check=True, capture_output=True, text=True).stdout)

def title(row):
    return f"{row['edge'].capitalize()} curved cliff · chunk {row['chunk']:02d}"

def points(row):
    p = row["p"]
    return [(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3],strict=True)]

def faces(row):
    i = row["i"]
    return list(zip(i[::3],i[1::3],i[2::3],strict=True))

def colors(row):
    c = row["c"]
    return list(zip(c[::3],c[1::3],c[2::3],strict=True))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = SOURCE
    paint = bpy.data.materials.new("Skyfall · cliff strata and moss")
    paint.use_nodes = True
    graph = paint.node_tree
    shader = graph.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .96
    color = graph.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "AtlasColor"
    graph.links.new(color.outputs["Color"],shader.inputs["Base Color"])
    for row in rows:
        world=points(row)
        origin=world[0]
        obj_mesh=bpy.data.meshes.new(title(row))
        obj_mesh.from_pydata([tuple(a-b for a,b in zip(q,origin,strict=True)) for q in world],[],faces(row))
        assert not obj_mesh.validate(), title(row)
        obj_mesh.update()
        layer=obj_mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
        for point,value in zip(layer.data,colors(row),strict=True):
            point.color=(*value,1)
        obj_mesh.materials.append(paint)
        obj=bpy.data.objects.new(title(row),obj_mesh)
        obj.location=origin
        obj["source_edge"]=row["edge"]
        obj["source_chunk"]=row["chunk"]
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(TARGET),compress=True)

def verify(in_layout=False):
    if not in_layout:
        bpy.ops.wm.open_mainfile(filepath=str(TARGET))
        assert bpy.context.scene.get("runtime_source")==SOURCE
    objects={obj.name:obj for obj in bpy.context.scene.objects
             if not in_layout or obj.get("source_file")==TARGET.name}
    assert len(objects)==len(rows)
    for row in rows:
        obj=objects[title(row)]
        assert obj.get("source_edge")==row["edge"] and obj.get("source_chunk")==row["chunk"]
        g=obj.data
        expected_pos=points(row)
        assert len(g.vertices)==len(expected_pos)
        for v,pos in zip(g.vertices,expected_pos,strict=True):
            assert max(abs(a-b) for a,b in zip(obj.matrix_world@v.co,pos,strict=True))<.003
        assert [tuple(f.vertices) for f in g.polygons]==faces(row)
        for v,tint in zip(g.color_attributes["AtlasColor"].data,colors(row),strict=True):
            assert max(abs(v.color[i]-tint[i]) for i in range(3))<1e-6
    print(f"Verified {len(rows)} editable cliff strips from the runtime positions, indices and vertex colors.")

if __name__ == "__main__":
    if "--verify" not in sys.argv:
        build()
    verify()
