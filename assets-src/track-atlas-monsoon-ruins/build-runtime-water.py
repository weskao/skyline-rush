"""Export Monsoon's exact river and puddle geometry, with a static water shader."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
CODE="""
import {Scene} from 'three';
import {createMonsoonRuinsRaceScene} from './src/monsoon-ruins-race-scene.ts';
const scene=new Scene(), r=createMonsoonRuinsRaceScene(scene), rows=[];
try {
 scene.updateMatrixWorld(true);
 for(const [chunk,root] of r.group.children.entries()) {
  if(root.name!=='monsoon-course-chunk-ground')continue;
  for(const [i,o] of root.children.entries()){
   if(o.name!=='monsoon-running-river'&&o.name!=='monsoon-rain-reflective-puddle')continue;
   const g=o.geometry,m=o.material;
   rows.push({key:[chunk,o.name,i].join('|'),kind:o.name, pts:[...g.attributes.position.array], faces:[...g.index.array],
    uv:g.attributes.uv?[...g.attributes.uv.array]:null,
    world:o.matrixWorld.toArray(),tint:m.color.toArray(),rough:m.roughness,alpha:m.opacity,metal:m.metalness});
  }
 }
}finally{r.dispose();}
console.log(JSON.stringify(rows));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",CODE],cwd=HERE.parent.parent,
                          capture_output=True,text=True,check=True).stdout)


def transform(m):
    return BASIS @ Matrix([m[i::4] for i in range(4)]) @ BASIS.inverted()


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_scope"]="Static physical-position preview. Rain, animated water and depth sorting remain runtime effects."
    first=rows[0]
    mat=bpy.data.materials.new("Monsoon river and puddles · shared")
    mat.diffuse_color=(*first["tint"],first["alpha"])
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=mat.diffuse_color
    shader.inputs["Roughness"].default_value=first["rough"]
    shader.inputs["Metallic"].default_value=first["metal"]
    shader.inputs["Alpha"].default_value=first["alpha"]
    shared={}
    for row in rows:
        p,f=row["pts"],row["faces"]
        meshkey=(tuple(p),tuple(f),tuple(row["uv"] or ()))
        mesh=shared.get(meshkey)
        if mesh is None:
            mesh=bpy.data.meshes.new(row["key"])
            mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],
                              list(zip(f[::3],f[1::3],f[2::3])))
            assert not mesh.validate(),row["key"]
            mesh.update()
            if row["uv"]:
                layer=mesh.uv_layers.new(name="RuntimeUV")
                for loop in mesh.loops:
                    i=loop.vertex_index*2
                    layer.data[loop.index].uv=row["uv"][i:i+2]
            mesh.materials.append(mat)
            shared[meshkey]=mesh
        obj=bpy.data.objects.new(row["key"],mesh)
        scene.collection.objects.link(obj)
        obj.matrix_world=transform(row["world"])
        obj["runtime_water_key"],obj["runtime_water_kind"]=row["key"],row["kind"]
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"monsoon-runtime-water.blend"),compress=True)
    print(len(rows),"placements/",len(shared),"shared meshes")

if __name__=="__main__":
    build()
