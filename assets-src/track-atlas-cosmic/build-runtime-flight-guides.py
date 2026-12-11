"""Export both rows of finite High flight-guide decals in the native route frame."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
SOURCE="""
import { Matrix4, Vector3 } from 'three';
import { appendWorldTourDetailMarks } from './src/world-tour-details.js';
const span={count:0},rows=[];
appendWorldTourDetailMarks(span,(_mesh,i,_id,s,lane,lift,size,_origin,frame)=>{
  const right=new Vector3(...frame.right), up=new Vector3(...frame.up);
  const position=new Vector3(frame.point.x,frame.point.y,frame.point.z)
    .addScaledVector(right,lane).addScaledVector(up,lift);
  const matrix=new Matrix4().makeBasis(right,up,new Vector3(...frame.forward).negate())
    .scale(new Vector3(...size)).setPosition(position);
  rows.push({s,lane,m:matrix.toArray()});
},'cosmic',0,10000,0,'high',false);
console.log(JSON.stringify(rows));
"""
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
INVERSE=BASIS.inverted()


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          text=True,capture_output=True,check=True).stdout)


def matrix_for(flat):
    return BASIS @ Matrix([flat[i::4] for i in range(4)]) @ INVERSE


def build():
    rows=extract()
    assert len(rows)==20
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/world-tour-details.js"
    bpy.ops.mesh.primitive_cube_add(size=1)
    temp=bpy.context.object
    mesh=temp.data
    mesh.name="Cosmic surface guide · linked"
    mesh.use_fake_user=True
    bpy.data.objects.remove(temp,do_unlink=True)
    coat=bpy.data.materials.new("Orbital pale guide")
    coat.diffuse_color=(.51,.53,.65,1)
    mesh.materials.append(coat)
    for row in rows:
        obj=bpy.data.objects.new(f"Flight guide · {row['s']:.3f} m / {row['lane']:+.3f}",mesh)
        obj["race_station_m"]=row["s"]
        obj["lane_m"]=row["lane"]
        scene.collection.objects.link(obj)
        obj.matrix_world=matrix_for(row["m"])
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"cosmic-runtime-flight-guides.blend"),compress=True)
    print("20 flight-guide placements share one editable unit box.")


if __name__=="__main__":
    build()
