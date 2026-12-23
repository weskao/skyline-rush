"""Mirror the historic street frontages from Taipei's finite race renderer."""
import json
import sys
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
SOURCE="""
import { applyTaipeiGateArcadeWarmth } from './src/taipei-heritage-arcade.ts';
import { detailPlan } from './src/world-tour-scene.js';
import { createSceneryKit,terrainHeight } from './src/world-tour-scenery.js';
const kit=createSceneryKit(),rows=[];
try{
  const g=kit.build('taipei','heritage-arcade').children[0].geometry;
  let warmColors;
  for(let chunk=8;chunk<=37;chunk++)for(const i of detailPlan('taipei',chunk,'high',true,true)){
    if(i.kind!=='heritage-arcade')continue;
    const group=kit.build('taipei',i.kind,i.size);
    kit.place(group,'taipei',i.distance,i.side*i.offset,terrainHeight('taipei',i.distance,i.side,i.offset),true);
    applyTaipeiGateArcadeWarmth(group,i);
    group.updateMatrixWorld(true);
    const mesh=group.children[0], warm=mesh.geometry!==g;
    if(warm)warmColors=Array.from(mesh.geometry.attributes.color.array);
    rows.push({s:i.distance,side:i.side,m:mesh.matrixWorld.toArray(),warm});
  }
  console.log(JSON.stringify({rows,warmColors,p:Array.from(g.attributes.position.array),
    c:Array.from(g.attributes.color.array),
    i:g.index?Array.from(g.index.array):Array.from({length:g.attributes.position.count},(_,i)=>i)}));
}finally{kit.dispose();}
"""
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE=BASIS.inverted()


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def matrix_for(a):
    return BASIS @ Matrix([a[i::4] for i in range(4)]) @ INVERSE


def build():
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/taipei-heritage-arcade.ts"
    mesh=bpy.data.meshes.new("Shared sandstone and terracotta arcades")
    p,c,i=(data[k] for k in ("p","c","i"))
    mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(i[::3],i[1::3],i[2::3])))
    assert not mesh.validate()
    mesh.update()
    ink=mesh.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
    for vertex,rgb in zip(ink.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
        vertex.color=(*rgb,1)
    material=bpy.data.materials.new("Historic sandstone façade")
    material.use_nodes=True
    shader=material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=.92
    color=material.node_tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name="AtlasColor"
    material.node_tree.links.new(color.outputs["Color"],shader.inputs["Base Color"])
    mesh.materials.append(material)
    warm = mesh.copy()
    warm.name = "West gate arcade · existing lantern bounce"
    for vertex, rgb in zip(warm.color_attributes["AtlasColor"].data,
                           zip(*[iter(data["warmColors"])]*3), strict=True):
        vertex.color = (*rgb, 1)
    for row in data["rows"]:
        side="East" if row["side"]==1 else "West"
        obj=bpy.data.objects.new(f"{side} stone arcade · {row['s']:.3f} m",warm if row["warm"] else mesh)
        obj["race_station_m"]=row["s"]
        obj["road_side"]=row["side"]
        scene.collection.objects.link(obj)
        obj.matrix_world=matrix_for(row["m"])
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"taipei-runtime-heritage-arcades.blend"),compress=True)
    print(f"{len(data['rows'])} placements, one warm palette, {len(mesh.polygons)} faces per arcade.")


def verify():
    data=extract()
    bpy.ops.wm.open_mainfile(filepath=str(HERE/"taipei-runtime-heritage-arcades.blend"))
    objects=list(bpy.context.scene.objects)
    assert len(objects)==len(data["rows"])
    assert len({o.data for o in objects})==2
    warm=[row for row in data["rows"] if row["warm"]]
    assert len(warm)==1 and warm[0]["side"]==-1 and round(warm[0]["s"])==1997
    for row in data["rows"]:
        side="East" if row["side"]==1 else "West"
        obj=bpy.data.objects[f"{side} stone arcade · {row['s']:.3f} m"]
        expect=matrix_for(row["m"])
        assert max(abs(obj.matrix_world[i][j]-expect[i][j]) for i in range(4) for j in range(4))<.0003
        assert len(obj.data.polygons)==1032
        rgb=data["warmColors"] if row["warm"] else data["c"]
        for c, values in zip(obj.data.color_attributes["AtlasColor"].data,zip(*[iter(rgb)]*3),strict=True):
            assert max(abs(c.color[k]-values[k]) for k in range(3))<1e-7
        for n,v in enumerate(obj.data.vertices):
            x,y,z=data["p"][3*n:3*n+3]
            assert max(abs(a-b) for a,b in zip(v.co,(x,-z,y),strict=True))<1e-7
    print(f"PASS: {len(objects)} exact transformed arcades, one warm palette, unchanged mesh.")


if __name__=="__main__":
    if "--verify-only" not in sys.argv:
        build()
    verify()
