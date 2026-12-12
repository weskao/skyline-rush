"""Fill missing race terrain and lava ribbons without duplicating existing dressed shores."""
import json
from pathlib import Path
from subprocess import run

import bpy

HERE = Path(__file__).resolve().parent
SOURCE = r"""
import {Scene} from 'three';
import {createVolcanicCrownRaceScene} from './src/volcanic-crown-race-scene.ts';
import {hasVolcanicBasaltRim} from './src/courses/volcanic-basalt-rim.ts';
import {hasVolcanicGallery} from './src/courses/volcanic-vent-gallery.ts';
import {volcanicEdgeLength} from './src/courses/volcanic-crown.ts';
import {VOLCANIC_CHUNK_METERS} from './src/courses/volcanic-crown-scene.ts';
const race=createVolcanicCrownRaceScene(new Scene()), rows=[];
try {
  for (const chunk of race.group.children) {
    const section=/^volcanic-(ground-\d+)-(\d+)$/.exec(chunk.name);
    if(!section)continue;
    const [,edge,i]=section, from=Number(i)*VOLCANIC_CHUNK_METERS;
    const to=Math.min(volcanicEdgeLength(edge),from+VOLCANIC_CHUNK_METERS);
    for (const side of ['left','right','lava']) {
      // These two existing archives carry full dressed shoulders, not just appendices.
      if(side!=='lava'&&(hasVolcanicGallery(edge,from,to)||hasVolcanicBasaltRim(edge,side==='left'?-1:1)))continue;
      const object=chunk.getObjectByName(side==='lava'?'lava-river':side+'-terrain');
      const g=object.geometry, max=g.userData.descentKerbStart??g.userData.lavaBankStart??g.attributes.position.count;
      if(!g.index)throw Error('Terrain indexing changed');
      const faces=[];
      for(let at=0;at<g.index.count;at+=3){
        const tri=[g.index.getX(at),g.index.getX(at+1),g.index.getX(at+2)];
        if(tri.every(k=>k<max))faces.push(...tri);
        else if(tri.some(k=>k<max))throw Error('An existing appendage entered the underlying shoulder');
      }
      const points=[...g.attributes.position.array.slice(0,max*3)], uv=g.attributes.uv?[...g.attributes.uv.array.slice(0,max*2)]:null;
      const tint=object.material.color?.toArray()??[1,1,1];
      const colors=g.attributes.color?[...g.attributes.color.array.slice(0,max*3)].map((x,i)=>x*tint[i%3]):null;
      rows.push({key:chunk.name+'|'+side,side,from,to,points,uv,faces,tint,colors});
    }
  }
}finally{race.dispose();}
console.log(JSON.stringify(rows));
"""


def extract():
    return json.loads(run(["node","--input-type=module","-e",SOURCE],cwd=HERE.parent.parent,
                          check=True,capture_output=True,text=True).stdout)


def material(key,tint):
    mat=bpy.data.materials.new(key)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=(*tint,1)
    shader.inputs["Roughness"].default_value=.94
    if key=="Volcanic lava · static reference":
        shader.inputs["Base Color"].default_value=(.34,.074,.012,1)
        shader.inputs["Emission Color"].default_value=(.73,.082,.007,1)
        shader.inputs["Emission Strength"].default_value=1.15
    elif key=="Volcanic shoulder · race palette":
        node=mat.node_tree.nodes.new("ShaderNodeVertexColor")
        node.layer_name="AtlasColor"
        mat.node_tree.links.new(node.outputs["Color"],shader.inputs["Base Color"])
    return mat


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_scope"]="Only uncovered shoulder meshes, plus continuous lava ribbon UVs. Lava is static preview."
    materials={}
    rows=extract()
    for row in rows:
        p, i, c=row["points"],row["faces"],row["colors"]
        name=row["key"]
        origin=(int(p[0]),int(-p[2]),0)
        g=bpy.data.meshes.new(name)
        g.from_pydata([(x-origin[0],-z-origin[1],y) for x,y,z in zip(p[::3],p[1::3],p[2::3])],[],
                      list(zip(i[::3],i[1::3],i[2::3])))
        assert not g.validate(),name
        g.update()
        if c:
            col=g.color_attributes.new(name="AtlasColor",type="FLOAT_COLOR",domain="POINT")
            for value,rgb in zip(col.data,zip(c[::3],c[1::3],c[2::3]),strict=True):
                value.color=(*rgb,1)
        if row["uv"]:
            layer=g.uv_layers.new(name="LavaRibbonUV")
            for loop in g.loops:
                j=2*loop.vertex_index
                layer.data[loop.index].uv=row["uv"][j:j+2]
        key="Volcanic lava · static reference" if row["side"]=="lava" else (
            "Volcanic shoulder · race palette" if c else "Volcanic shoulder · basalt")
        if key not in materials:
            materials[key]=material(key,row["tint"])
        g.materials.append(materials[key])
        obj=bpy.data.objects.new(name,g)
        obj.location=origin
        obj["runtime_valley_key"],obj["runtime_valley_side"]=name,row["side"]
        obj["runtime_from_m"],obj["runtime_to_m"]=row["from"],row["to"]
        scene.collection.objects.link(obj)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"volcanic-crown-runtime-valley.blend"),compress=True)
    print(len(rows),"missing slope/lava parts,",{s:sum(r["side"]==s for r in rows) for s in ("left","right","lava")})


if __name__=="__main__":
    build()
