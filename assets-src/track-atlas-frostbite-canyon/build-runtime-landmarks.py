"""Export the mainline reflectors, crystal field and ice arch from the original race."""
import json
from pathlib import Path
from runpy import run_path
from subprocess import run
import bpy

HERE=Path(__file__).resolve().parent
SOURCE="""
import {Matrix4,Scene} from 'three';
import {createFrostbiteRaceScene} from './src/frostbite-race-scene.ts';
const race=createFrostbiteRaceScene(new Scene());
const input=[];
try {
  race.group.updateMatrixWorld(true);
  const crystals=race.group.getObjectByName('cyan-crystals');
  const reflectors=race.group.getObjectByName('edge-reflectors');
  const arch=race.group.getObjectByName('ice-arch');
  const temp=new Matrix4();
  const pack=(o,key,from=0,count=o.isInstancedMesh?o.count:1)=>{
    const m=o.material,g=o.geometry;
    return {key,pos:[...g.attributes.position.array],faces:[...g.index.array],
      pigment:g.attributes.color?[...g.attributes.color.array]:null,
      material:{rgb:m.color.toArray(),glow:m.emissive.toArray(),intensity:m.emissiveIntensity,
        roughness:m.roughness,metalness:m.metalness,alpha:m.opacity},
      transforms:Array.from({length:count},(_,i)=>{if(!o.isInstancedMesh)return o.matrixWorld.toArray();
        o.getMatrixAt(from+i,temp);return temp.premultiply(o.matrixWorld).toArray();
      })};
  };
  input.push(pack(crystals,'Cyan crystal field'),pack(reflectors,'Mainline reflector',0,reflectors.count-18));
  arch.children.forEach((o,i)=>input.push(pack(o,['Ice arch rock','Ice arch crystal crust','Ice arch snow cap'][i])));
  const finishMatrix=pack(reflectors,'finish',reflectors.count-18,18).transforms;
  console.log(JSON.stringify({input,finishMatrix}));
}finally{race.dispose();}
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                      capture_output=True,text=True,check=True).stdout)


def build():
    helpers=run_path(str(HERE/"build-runtime-shortcuts.py"))
    data=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_source"]="src/frostbite-race-scene.ts"
    for row in data["input"]:
        key=row["key"]
        collection=bpy.data.collections.new(key)
        scene.collection.children.link(collection)
        p,f=row["pos"],row["faces"]
        mesh=bpy.data.meshes.new(key)
        mesh.from_pydata(list(zip(p[::3],[-z for z in p[2::3]],p[1::3])),[],list(zip(f[::3],f[1::3],f[2::3])))
        assert not mesh.validate(),key
        mesh.update()
        material=helpers["material"](key,row["material"])
        pigment=row["pigment"]
        if pigment is not None:
            colors=mesh.color_attributes.new(name="AtlasCrystalPigment",type="FLOAT_COLOR",domain="POINT")
            for i,entry in enumerate(colors.data):
                entry.color=(*pigment[i*3:i*3+3],1)
            tree=material.node_tree
            attribute=tree.nodes.new("ShaderNodeVertexColor")
            attribute.layer_name=colors.name
            tint=tree.nodes.new("ShaderNodeMixRGB")
            tint.blend_type="MULTIPLY"
            tint.inputs[0].default_value=1
            tint.inputs[1].default_value=material.diffuse_color
            tree.links.new(attribute.outputs["Color"],tint.inputs[2])
            tree.links.new(tint.outputs["Color"],tree.nodes.get("Principled BSDF").inputs["Base Color"])
        mesh.materials.append(material)
        for i,mat in enumerate(row["transforms"]):
            obj=bpy.data.objects.new(f"{key} · {i+1:04d}",mesh)
            obj["runtime_landmark"],obj["runtime_instance"]=key,i
            collection.objects.link(obj)
            obj.matrix_world=helpers["from_three"](mat)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"frostbite-runtime-landmarks.blend"),compress=True)
    print(f"Exported {len(scene.objects)} exact landmark placements on {len(data['input'])} meshes.")


if __name__=="__main__":
    build()
