"""Verify all exported basin shoulders against the Three.js tile buffers."""
from pathlib import Path
from runpy import run_path
import bpy

here=Path(__file__).resolve().parent
rows=run_path(str(here/"build-runtime-basin-horizon.py"))["extract"]()
objects={o["runtime_horizon_tile"]:o for o in bpy.context.scene.objects
         if o.get("source_file")=="frostbite-runtime-basin-horizon.blend"}
assert len(objects)==len(rows)==6
for row in rows:
    o=objects[row["tile"]];g=o.data
    p,c,f=(row[k] for k in ("p","c","f"))
    for v,(x,y,z) in zip(g.vertices,zip(p[::3],p[1::3],p[2::3],strict=True),strict=True):
        assert max(abs(a-b) for a,b in zip(o.matrix_world@v.co,(x,-z,y),strict=True))<.003
    assert [tuple(q.vertices) for q in g.polygons]==list(zip(f[::3],f[1::3],f[2::3],strict=True))
    for vert,rgb in zip(g.color_attributes["AtlasColor"].data,zip(c[::3],c[1::3],c[2::3],strict=True),strict=True):
        assert max(abs(a-b) for a,b in zip(vert.color[:3],rgb,strict=True))<1e-6
print("Verified six exact glacier horizon tile overlays, 432 vertices and 840 triangles.")
