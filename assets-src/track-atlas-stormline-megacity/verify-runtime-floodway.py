"""Match the bank, water, inlets and linked dry shoulders to game geometry."""
import ast
import json
from pathlib import Path
from subprocess import run

import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
tree=ast.parse((here/"build-runtime-floodway.py").read_text())
export=next(ast.literal_eval(item.value) for item in tree.body if isinstance(item,ast.Assign)
            and any(isinstance(target,ast.Name) and target.id=="code" for target in item.targets))
data=json.loads(run(["node","--input-type=module","-e",export],cwd=here.parent.parent,
                    capture_output=True,text=True,check=True).stdout)
obj,=(o for o in bpy.context.scene.objects if o.get("source_file")=="stormline-runtime-floodway.blend")
mesh=obj.data
p,c,f,flow=(data[k] for k in ("position","color","faces","flow"))
assert len(mesh.vertices)*3==len(p)==len(c)==len(flow)
assert len(mesh.polygons)*3==len(f)
colors=mesh.color_attributes["AtlasColor"].data
for i,v in enumerate(mesh.vertices):
    x,y,z=p[i*3:i*3+3]
    assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.002
    assert max(abs(a-b) for a,b in zip(colors[i].color[:3],c[i*3:i*3+3]))<.00001
    assert abs(mesh.attributes["WaterMask"].data[i].value-max(0,flow[i*3]))<.00001
    assert abs(mesh.attributes["ConcreteSlopeMask"].data[i].value-max(0,-flow[i*3]))<.00001
for i,poly in enumerate(mesh.polygons):
    assert tuple(poly.vertices)==tuple(f[i*3:i*3+3])
uv=mesh.uv_layers["FlowUV"]
for loop in mesh.loops:
    i=loop.vertex_index*3
    assert (uv.data[loop.index].uv-Vector((flow[i+1]/data["length"],flow[i+2]))).length<.00001
right=data["right"]
parts=[(f"Far-bank buttress · {rib['station']:04d} m",rib["from"],rib["to"]) for rib in data["ribs"]]
parts+=[("Right bank under the bridge",right["from"],right["outletFrom"]),
        ("Flood outlet headwall",right["outletFrom"],right["to"])]
for name,start,stop in parts:
    group=obj.vertex_groups[name]
    members={v.index for v in mesh.vertices if any(g.group==group.index for g in v.groups)}
    assert members==set(range(start,stop))
print(f"Verified the exact native flood bank and water, including {len(data['ribs'])} far-bank buttresses, the right bank and the outlet.")
