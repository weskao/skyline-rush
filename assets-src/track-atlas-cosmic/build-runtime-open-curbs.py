"""Export the raised shoulder instances from the live Cosmic scene into editable Blender pieces."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
SOURCE="""
import { Matrix4, Scene } from 'three';
import { createWorldTourScene } from './src/world-tour-scene.js';
import { cosmicOpenCurbRise } from './src/cosmic-open-curb.ts';
import { RACE_TRACKS } from './src/game.js';
import { trackPoint } from './src/track-paths.ts';
import { ROAD_CHARACTER } from './src/world-tour-terrain-profile.js';
const scene=new Scene(),tour=createWorldTourScene(scene),read=new Matrix4(),instances=[];
let prototype;
try {
  for(let origin=5520;origin<=8520;origin+=120){
    tour.update('cosmic',origin,'high',RACE_TRACKS.cosmic.sections,0,true,false,0,true);
    const start=origin-160,point=trackPoint('cosmic',origin);
    const mesh=scene.getObjectByName('World Tour sidewalk'),g=mesh.geometry;
    prototype??={p:Array.from(g.attributes.position.array),f:Array.from(g.index.array)};
    for(let row=0;row*12+start+6<origin+120;row++){
      const s=row*12+start+6;
      if(s<origin||cosmicOpenCurbRise(s)<=0)continue;
      for(let slot=0;slot<2;slot++){
        mesh.getMatrixAt(row*2+slot,read);
        read.elements[12]+=point.x;read.elements[13]+=point.y;read.elements[14]+=point.z;
        instances.push({s,side:slot*2-1,m:read.toArray()});
      }
    }
  }
  console.log(JSON.stringify({instances,prototype,color:ROAD_CHARACTER.cosmic.shoulder}));
} finally { tour.dispose(); }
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
    geometry=bpy.data.meshes.new("Open-deck curb · shared unit box")
    p,f=(data["prototype"][k] for k in ("p","f"))
    geometry.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(f[::3],f[1::3],f[2::3])))
    assert not geometry.validate()
    geometry.update()
    material=bpy.data.materials.new("Orbital matte verge")
    color=data["color"][1:]
    def linear(channel):
        c=int(color[channel:channel+2],16)/255
        return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    material.diffuse_color=(*[linear(i) for i in (0,2,4)],1)
    material.roughness=.97
    geometry.materials.append(material)
    for row in data["instances"]:
        obj=bpy.data.objects.new(f"Cosmic outer curb · {row['s']:05d} m · {row['side']:+d}",geometry)
        obj["race_station_m"],obj["runtime_side"]=row["s"],row["side"]
        scene.collection.objects.link(obj)
        obj.matrix_world=matrix_for(row["m"])
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"cosmic-runtime-open-curbs.blend"),compress=True)
    print(f"Editable elevated verges: {len(data['instances'])} instances sharing one mesh.")


if __name__=="__main__":
    build()
