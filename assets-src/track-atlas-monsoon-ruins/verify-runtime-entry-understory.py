"""Compare the entrance foreground leaf patches and retaining wall meshes with the live terrain batch."""
from pathlib import Path
from runpy import run_path

import bpy

here=Path(__file__).resolve().parent
extract=run_path(str(here/"build-runtime-entry-understory.py"))["extract"]

for group,stem,stations in (
    ("entryUnderstory","entry-understory",[500,513,534,570,588,620,654,702]),
    ("entryRetainingWall","entry-retaining-wall",[1185,1222]),
    ("terminalFoldedLeaf","terminal-understory",[12328,12330,12332,12383,12385,12387,12411,12413,12415]),
):
    rows=extract(group)
    objects={o["runtime_station_m"]:o for o in bpy.context.scene.objects
             if o.get("source_file")==f"monsoon-runtime-{stem}.blend"}
    assert sorted(objects)==[row["station"] for row in rows]==stations
    for row in rows:
        obj=objects[row["station"]]
        p,c,f=(row[k] for k in ("points","colors","indices"))
        mesh=obj.data
        for vertex,(x,y,z) in zip(mesh.vertices,zip(p[::3],p[1::3],p[2::3],strict=True),strict=True):
            assert max(abs(a-b) for a,b in zip(obj.matrix_world@vertex.co,(x,-z,y),strict=True))<.002
        colors=mesh.color_attributes["AtlasColor"].data
        for item,want in zip(colors,zip(c[::3],c[1::3],c[2::3],strict=True),strict=True):
            assert max(abs(a-b) for a,b in zip(item.color[:3],want,strict=True))<1e-6
        assert [tuple(face.vertices) for face in mesh.polygons]==list(zip(f[::3],f[1::3],f[2::3],strict=True))
    print(f"Verified {stem} at {stations}: exact terrain geometry and tint.")
