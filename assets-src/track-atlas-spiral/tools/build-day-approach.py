"""Linked editable overlay for the two finite daylight Sky Spiral stations."""
import hashlib
import json
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

MASTER_HASH = "2913e7a5e7e1b31a01f2f16afb66305ea655df960431fe883ca1d02dc0149ef5"
MASTER_REL = "//../spiral-landmarks/spiral-landmarks.blend"
COLLECTION = "Sky Spiral | daylight approach replacement stations"


def matrix(placement):
    p = placement
    return Matrix.Translation((p["x"], -p["z"], p["y"])) @ Matrix.Rotation(p["yaw"], 4, "Z")


def name(slot):
    return f"Daylight replacement for Outlet {slot:03d} | station"


def make(doc, output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene["scope"] = "Finite daylight Medium/High only. Hide stock station outlets 028 and 029 before adding this overlay."
    assert not output.exists()
    bpy.ops.wm.save_as_mainfile(filepath=str(output))
    with bpy.data.libraries.load(MASTER_REL, link=True, relative=True) as (source, linked):
        assert "station" in source.objects
        linked.objects = ["station"]
    master, = linked.objects
    assert master.type == "MESH" and master.data.library is not None
    overlays = bpy.data.collections.new(COLLECTION)
    scene.collection.children.link(overlays)
    for row in doc:
        obj = bpy.data.objects.new(name(row["id"]), master.data)
        overlays.objects.link(obj)
        obj.matrix_world = matrix(row["daylight"])
        obj["replaces"] = f"Outlet {row['id']:03d} | station"
        obj["source_native_library_object"] = master
        obj["runtime_placement"] = json.dumps(row["daylight"], sort_keys=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(output), relative_remap=False, compress=True)


def verify(doc):
    overlays = bpy.data.collections[COLLECTION]
    assert len(overlays.objects) == 2
    meshes = []
    for row in doc:
        obj = overlays.objects[name(row["id"])]
        wanted = matrix(row["daylight"])
        assert max(abs(obj.matrix_world[r][c] - wanted[r][c]) for r in range(4) for c in range(4)) < 0.0001
        assert json.loads(obj["runtime_placement"]) == row["daylight"]
        assert obj["source_native_library_object"].data == obj.data
        assert obj.data.library.filepath == MASTER_REL
        assert len(obj.data.vertices) > 0
        meshes.append(obj.data)
    assert meshes[0] == meshes[1]
    print("REOPENED Sky Spiral approach: 2 exact transforms, 1 shared linked canonical native station mesh")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    assert len(args) == 2 or args[2:] == ["--verify-only"]
    source, output = [Path(x).resolve() for x in args[:2]]
    doc = json.loads(source.read_text())
    assert [row["id"] for row in doc] == [28, 29]
    master = output.parent.parent / "spiral-landmarks" / "spiral-landmarks.blend"
    assert hashlib.sha256(master.read_bytes()).hexdigest() == MASTER_HASH
    if len(args) == 2:
        make(doc, output)
    bpy.ops.wm.open_mainfile(filepath=str(output))
    verify(doc)

