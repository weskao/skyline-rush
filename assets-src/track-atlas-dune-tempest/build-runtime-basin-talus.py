"""Export the runtime Dune basin talus as editable, shared Blender geometry."""
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
FILE = "dune-tempest-runtime-basin-talus.blend"
NAME = "Dune basin sandstone talus"
SOURCE = """
import {createDuneTerrain} from './src/courses/dune-tempest-terrain.ts';
import {Matrix4, Color} from 'three';
const t=createDuneTerrain();
try {
  t.update(0,0,'high',{edgeId:'stone-ring-outlet',localS:455});
  const rock=t.group.getObjectByName('Dune basin sandstone talus');
  const m=new Matrix4(),rgb=new Color(),rows=[];
  for(let i=0;i<rock.count;i++){
    rock.getMatrixAt(i,m);rock.getColorAt(i,rgb);
    rows.push({matrix:m.toArray(),rgb:rgb.toArray()});
  }
  const p=rock.geometry.getAttribute('position');
  console.log(JSON.stringify({positions:[...p.array],rows}));
} finally { t.dispose(); }
"""
BASIS = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE = BASIS.inverted()


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],
                          cwd=HERE.parent.parent,text=True,capture_output=True,check=True).stdout)


def matrix_for(flat):
    return BASIS @ Matrix([flat[i::4] for i in range(4)]) @ INVERSE


def vertices(data):
    p = data["positions"]
    return [(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]


def faces(data):
    return [(i,i+1,i+2) for i in range(0,len(data["positions"])//3,3)]


def build():
    data = extract()
    assert len(data["rows"]) == 55
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["runtime_source"] = "src/courses/dune-basin-talus.ts"
    mesh = bpy.data.meshes.new(NAME)
    mesh.from_pydata(vertices(data),[],faces(data))
    assert not mesh.validate()
    mesh.update()
    mat=bpy.data.materials.new("Dune sandstone · local mineral color")
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    bsdf=nodes.get("Principled BSDF")
    info=nodes.new("ShaderNodeObjectInfo")
    mat.node_tree.links.new(info.outputs["Color"],bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value=.96
    mesh.materials.append(mat)
    for i,row in enumerate(data["rows"]):
        obj=bpy.data.objects.new(f"Basin talus · {i+1:02d}",mesh)
        obj["basin_talus_index"]=i
        obj.color=(*row["rgb"],1)
        obj.matrix_world=matrix_for(row["matrix"])
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/FILE),compress=True)


def verify_placed(objects,data):
    assert len(objects)==len(data["rows"])==55
    assert len({obj.data for obj in objects})==1
    verts,polys=vertices(data),faces(data)
    for i,obj in enumerate(sorted(objects,key=lambda o:o["basin_talus_index"])):
        assert obj["basin_talus_index"]==i
        row=data["rows"][i]
        matrix=matrix_for(row["matrix"])
        assert max(abs(a-b) for v,w in zip(obj.matrix_world,matrix) for a,b in zip(v,w))<.002
        assert max(abs(a-b) for a,b in zip(obj.color[:3],row["rgb"]))<.00002
        assert len(obj.data.vertices)==len(verts) and len(obj.data.polygons)==20
        assert all((a.co-Vector(b)).length<.00003 for a,b in zip(obj.data.vertices,verts))
        assert all(tuple(a.vertices)==b for a,b in zip(obj.data.polygons,polys))


if __name__=="__main__":
    build()
