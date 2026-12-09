"""Export the exact Monsoon tree placement maximum as compact editable instances."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Matrix

HERE=Path(__file__).resolve().parent
PARTS=("trunk","canopy","crown")
CODE="""
import {Scene,Matrix4,Color} from 'three';
import {createMonsoonRuinsRaceScene} from './src/monsoon-ruins-race-scene.ts';
const race=createMonsoonRuinsRaceScene(new Scene()), rows=Array.from({length:3},()=>[]);
const mat=new Matrix4(), color=new Color();
try{
  for(const [chunk,root] of race.group.children.entries()){
    if(!root.name.startsWith('monsoon-course-chunk-'))continue;
    const batches=root.children.filter(o=>o.name==='monsoon-mixed-rainforest-canopy');
    if(batches.length!==3||batches.some(b=>b.count!==batches[0].count))throw Error('Forest batch layout changed');
    batches.forEach((b,j)=>{
      for(let i=0;i<b.count;i++){
        b.getMatrixAt(i,mat);
        if(b.instanceColor)b.getColorAt(i,color);else color.setRGB(1,1,1);
        rows[j].push({chunk,index:i,matrix:mat.toArray(),tint:color.toArray()});
      }
    });
  }
}finally{race.dispose();}
console.log(JSON.stringify(rows));
"""
BASIS=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))


def extract():
    return json.loads(run(["node","--input-type=module","-e",CODE], cwd=HERE.parent.parent,
                          capture_output=True,text=True,check=True).stdout)


def transformed(row):
    raw=row["matrix"]
    world=BASIS @ Matrix([raw[i::4] for i in range(4)]) @ BASIS.inverted()
    p,r,s=world.decompose()
    return p,r.to_euler(),s


def vector_field(mesh,name,coords):
    attribute=mesh.attributes.new(name,"FLOAT_VECTOR","POINT")
    attribute.data.foreach_set("vector",[element for vec in coords for element in vec])


def preview_nodes(template):
    tree=bpy.data.node_groups.new(f"{template.name} · exact tree instances","GeometryNodeTree")
    tree.interface.new_socket(name="Geometry",in_out="INPUT",socket_type="NodeSocketGeometry")
    tree.interface.new_socket(name="Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
    n,l=tree.nodes,tree.links
    inlet,outlet=n.new("NodeGroupInput"),n.new("NodeGroupOutput")
    inlet.location=(-540,240)
    outlet.location=(345,200)
    copy=n.new("GeometryNodeObjectInfo")
    copy.inputs["Object"].default_value=template
    copy.inputs["As Instance"].default_value=True
    copy.location=(-540,60)
    instance=n.new("GeometryNodeInstanceOnPoints")
    instance.location=(85,200)
    l.new(inlet.outputs["Geometry"],instance.inputs["Points"])
    l.new(copy.outputs["Geometry"],instance.inputs["Instance"])
    def field(name,y):
        attr=n.new("GeometryNodeInputNamedAttribute")
        attr.data_type="FLOAT_VECTOR"
        attr.inputs["Name"].default_value=name
        attr.location=(-540,y)
        return attr.outputs["Attribute"]
    rotate=n.new("FunctionNodeEulerToRotation")
    rotate.location=(-220,-215)
    l.new(field("RaceRotation",-175),rotate.inputs[0])
    l.new(rotate.outputs[0],instance.inputs["Rotation"])
    l.new(field("RaceScale",-340),instance.inputs["Scale"])
    l.new(instance.outputs["Instances"],outlet.inputs["Geometry"])
    return tree


def build():
    groups=extract()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["runtime_scope"]="Medium constructor's stored maximum; live distance culling and Low density are not baked."
    with bpy.data.libraries.load(str(HERE/"monsoon-runtime-canopy.blend"),link=False) as (source,target):
        target.objects=source.objects
    templates={obj.name.split()[-1]:obj for obj in target.objects}
    show=bpy.data.collections.new("Runtime forest points and shared mesh templates")
    scene.collection.children.link(show)
    for kind,rows in zip(PARTS,groups,strict=True):
        template=templates[kind]
        show.objects.link(template)
        template.location=(0,0,0)
        template.hide_render=True
        template.hide_set(True)
        template["forest_role"]="template"
        template["forest_kind"]=kind
        transforms=[transformed(row) for row in rows]
        mesh=bpy.data.meshes.new(f"Monsoon {kind} point layout")
        mesh.from_pydata([p for p,_,_ in transforms],[],[])
        vector_field(mesh,"RaceRotation",[r for _,r,_ in transforms])
        vector_field(mesh,"RaceScale",[s for _,_,s in transforms])
        tint=mesh.color_attributes.new(name="RaceInstanceTint",type="FLOAT_COLOR",domain="POINT")
        tint.data.foreach_set("color",[x for row in rows for x in (*row["tint"],1)])
        for name,source in (("RaceChunk","chunk"),("RaceTreeID","index")):
            attr=mesh.attributes.new(name,"INT","POINT")
            attr.data.foreach_set("value",[row[source] for row in rows])
        obj=bpy.data.objects.new(f"Monsoon {kind} · whole race forest",mesh)
        obj["forest_role"],obj["forest_kind"]="placement",kind
        show.objects.link(obj)
        obj.modifiers.new(name="Shared race canopy meshes",type="NODES").node_group=preview_nodes(template)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"monsoon-runtime-forest.blend"),compress=True)
    print("Native canopy instance controls:",[len(x) for x in groups])


if __name__=="__main__":
    build()
