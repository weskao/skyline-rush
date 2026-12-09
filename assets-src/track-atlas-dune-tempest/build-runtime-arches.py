"""Copy the four real Dune landmarks to editable world-placed Blender stone meshes."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
SOURCE="""
import {Group} from 'three';
import {createDuneTempestVisualChunk} from './src/courses/dune-tempest-chunk.ts';
import {DUNE_TEMPEST_COURSE} from './src/courses/dune-tempest.ts';
import {PLAYABLE_COURSE_GRAPH as graph} from './src/courses/dune-tempest-runtime-adapter.ts';
import {routeLength,sampleRoute} from './src/course-route-frame.ts';
const root=new Group(), length=id=>routeLength(graph,id), sample=(id,s)=>sampleRoute(graph,id,s), rows=[];
for(const {id,edgeId,atFraction} of DUNE_TEMPEST_COURSE.landmarks){
 const max=length(edgeId), s=max*atFraction;
 const chunk=createDuneTempestVisualChunk(root,edgeId,Math.max(0,s-15),Math.min(max,s+15),length,sample,'medium');
 try{
  root.updateMatrixWorld(true);
  const m=chunk.group.getObjectByName('Dune landmark '+id).getObjectByName('Natural stone arch'),g=m.geometry;
  rows.push({id,edgeId,s,positions:[...g.attributes.position.array],indices:[...g.index.array],
    color:m.material.color.toArray(),transform:m.matrixWorld.toArray()});
 }finally{chunk.dispose();}
}
console.log(JSON.stringify(rows));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          capture_output=True,text=True,check=True).stdout)


def fixed(m):
    return BASIS @ Matrix([m[i::4] for i in range(4)]) @ BASIS.inverted()


def build():
    rows=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    mat=bpy.data.materials.new("Dune canyon stone · exact shared paint")
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=1
    shader.inputs["Base Color"].default_value=(*rows[0]["color"],1)
    mat.diffuse_color=(*rows[0]["color"],1)
    for row in rows:
        name=row["id"]
        p,f=row["positions"],row["indices"]
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate(),name
        mesh.update()
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        obj["runtime_arch_key"],obj["runtime_arch_edge"],obj["runtime_arch_local_m"]=name,row["edgeId"],row["s"]
        obj.matrix_world=fixed(row["transform"])
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"dune-tempest-runtime-arches.blend"),compress=True)
    print(len(rows),"editable race arches saved")

if __name__=="__main__":
    build()
