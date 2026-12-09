"""Compare relocated native fin vertices and baked mineral colours to the race."""
import json
from pathlib import Path
from subprocess import run
import bpy
from mathutils import Vector

here=Path(__file__).resolve().parent
data=json.loads(run(["node",str(here/"export-runtime-fins.mjs")],cwd=here.parent.parent,
                    text=True,capture_output=True,check=True).stdout)
scene=bpy.context.scene
parts=[o for o in scene.objects if o.get("source_file")=="dune-tempest-runtime-fins.blend"]
assert len(parts)==19 and len({obj.data for obj in parts})==19
for edge,row in data.items():
    xyz,rgb,indices=(row[k] for k in ("points","colors","faces"))
    size=row["verticesPerFin"]
    for first in range(0,len(xyz)//3,size):
        name=f"{edge} · fin {first//size+1:02d}"
        obj=next(o for o in parts if o.name==name)
        mesh=obj.data
        assert len(mesh.vertices)==size
        colors=mesh.color_attributes["AtlasColor"].data
        assert len(colors)==size
        for i,v in enumerate(mesh.vertices,start=first):
            x,y,z=xyz[i*3:i*3+3]
            assert (obj.matrix_world@v.co-Vector((x,-z,y))).length<.001
            assert all(abs(a-b)<.000001 for a,b in zip(colors[i-first].color[:3],rgb[i*3:i*3+3]))
        expected=[tuple(v-first for v in indices[i:i+3]) for i in range(0,len(indices),3)
                  if first<=indices[i]<first+size]
        assert [tuple(f.vertices) for f in mesh.polygons]==expected
assert not bpy.data.libraries
print("Verified 19 exact native sandstone fins: placement, face order and baked face-specific palette.")
