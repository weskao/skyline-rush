"""Export the photo-matched Blender fender, tail and rims into both optimized GLBs.

Use Blender --background --factory-startup --python-exit-code 7 --python
assets-src/roadster2/promote-photo-trim.py. Existing rigs, buffer data, meshopt
and baked KTX2 payloads are preserved; replace only the relevant named meshes.
"""
import copy
import json
import os
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "build"))
from roadster_materials import make_materials
from roadster_geom import merge, part
from roadster_parts import add_photo_fender_trim, front_parts, plate_free_tail_panels, rear_parts
from roadster_photo_lighting import add_photo_light_nodes
from roadster_photo_wheel import photo_static_wheel, photo_wheel_finishes


def read_glb(path):
    raw = path.read_bytes()
    magic, version, size, json_len, json_tag = struct.unpack_from("<4sIII4s", raw)
    assert (magic, version, size, json_tag) == (b"glTF", 2, len(raw), b"JSON")
    base = 20 + json_len
    n, label = struct.unpack_from("<I4s", raw, base)
    assert label == b"BIN\0" and base + 8 + n == size
    return json.loads(raw[20:base]), raw[base + 8:]


def pad(data, byte):
    return data + byte * (-len(data) % 4)


def remove_terminal_lighting_export(model, data, nodes):
    """Rebuild the last photo-lighting group without appending an unused copy to the shipping GLB."""
    meshes = {model["nodes"][i]["mesh"] for i in nodes}
    primitives = [p for i in meshes for p in model["meshes"][i]["primitives"]]
    materials = {p["material"] for p in primitives}
    accessors = {i for p in primitives for i in (p["indices"], *p["attributes"].values())}
    views = {model["accessors"][i]["bufferView"] for i in accessors}
    slices = {"meshes": meshes, "materials": materials, "accessors": accessors, "bufferViews": views}
    for key, indexes in slices.items():
        assert indexes == set(range(min(indexes), len(model[key]))), f"{key}: photo export must be terminal"
    assert not any(n.get("mesh") in meshes for i, n in enumerate(model["nodes"]) if i not in nodes)
    assert not any(p.get("material") in materials or p.get("indices") in accessors
                   or accessors.intersection(p["attributes"].values())
                   for mesh in model["meshes"][:min(meshes)] for p in mesh["primitives"])
    assert not any(a.get("bufferView") in views for a in model["accessors"][:min(accessors)])
    assert not any(i.get("bufferView") in views for i in model.get("images", []))
    assert not any(s[k] in accessors for a in model.get("animations", []) for s in a["samplers"] for k in ("input", "output"))
    end = min(model["bufferViews"][i].get("byteOffset", 0) for i in views)
    for v in model["bufferViews"][:min(views)]:
        for view in (v, v.get("extensions", {}).get("EXT_meshopt_compression")):
            if view is not None:
                assert view.get("byteOffset", 0) + view["byteLength"] <= end, "Retained payload is not before photo export"
    for key, indexes in slices.items():
        del model[key][min(indexes):]
    return data[:end]


def append_trim(path, parts, extra, replace_family=None, already=None):
    model, data = read_glb(path)
    names = {node["name"] for node in parts["nodes"]}
    existing = {n["name"]: i for i, n in enumerate(model["nodes"]) if n.get("name") in names}
    if replace_family:
        assert existing.keys() == names, "Missing original named mesh"
        def is_finished(index):
            if already:
                return model["nodes"][index].get("extras", {}).get(already) is True
            mesh = model["meshes"][model["nodes"][index]["mesh"]]
            return all(model["materials"][p["material"]]["name"].startswith(replace_family)
                       for p in mesh["primitives"])
        done = [is_finished(i) for i in existing.values()]
        if any(done):
            assert all(done), "Refusing a partially patched family"
            print(f"{path.name}: replacement already applied")
            return
    elif existing:
        assert existing.keys() == names, "Refusing a partially patched GLB"
        print(f"{path.name}: trim already applied")
        return
    if replace_family == "lower-outlets" and all(
        model["nodes"][i].get("extras", {}).get("profiledLowerOutlets") is True for i in existing.values()
    ):
        data = remove_terminal_lighting_export(model, data, set(existing.values()))
    assert len(parts["buffers"]) == 1
    assert set(parts.get("extensionsUsed", [])) <= set(model.get("extensionsUsed", []))
    assert not parts.get("textures")
    offsets = {key: len(model[key]) for key in ("nodes", "meshes", "materials", "accessors", "bufferViews")}
    src = copy.deepcopy(parts)
    for view in src["bufferViews"]:
        assert view.get("buffer", 0) == 0
        view["byteOffset"] = view.get("byteOffset", 0) + len(data)
    for acc in src["accessors"]:
        assert "sparse" not in acc
        acc["bufferView"] += offsets["bufferViews"]
    for mesh in src["meshes"]:
        for p in mesh["primitives"]:
            p["indices"] += offsets["accessors"]
            p["attributes"] = {k: v + offsets["accessors"] for k, v in p["attributes"].items()}
            p["material"] += offsets["materials"]
    for node in src["nodes"]:
        assert not node.get("children") and not node.get("skin")
        node["mesh"] += offsets["meshes"]
    for key in offsets:
        if replace_family and key == "nodes":
            continue
        model[key].extend(src[key])
    if replace_family:
        for node in src["nodes"]:
            model["nodes"][existing[node["name"]]] = node
    else:
        scene = model["scenes"][model.get("scene", 0)]
        scene["nodes"].extend(i + offsets["nodes"] for i in src["scenes"][src.get("scene", 0)]["nodes"])
    payload = data + extra
    model["buffers"][0]["byteLength"] = len(payload)
    text = pad(json.dumps(model, separators=(",", ":")).encode(), b" ")
    payload = pad(payload, b"\0")
    result = struct.pack("<4sIII4s", b"glTF", 2, 28 + len(text) + len(payload), len(text), b"JSON")
    result += text + struct.pack("<I4s", len(payload), b"BIN\0") + payload
    temp = path.with_suffix(".tmp")
    temp.write_bytes(result)
    temp.replace(path)
    print(f"{path.name}: {len(result)} bytes")


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    collection = bpy.data.collections.new("photo_trim")
    bpy.context.scene.collection.children.link(collection)
    mats = make_materials()
    add_photo_fender_trim(collection, mats)
    directory = Path(os.environ["ROADSTER_GLB_DIR"]) if "ROADSTER_GLB_DIR" in os.environ else HERE.parent.parent / "public" / "models" / "roadster2"
    with TemporaryDirectory() as tmp:
        overlay = Path(tmp) / "fender.glb"
        bpy.ops.export_scene.gltf(filepath=str(overlay), export_format="GLB")
        trim, extra = read_glb(overlay)
        for name in ("roadster2.glb", "roadster2-low.glb"):
            append_trim(directory / name, trim, extra)
        for obj in list(collection.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        clean_paint = mats["roadster_paint"].copy()
        clean_paint.name = "roadster_tail_clean_paint"
        part("tail_panels", collection, *plate_free_tail_panels(), clean_paint)
        overlay = Path(tmp) / "tail.glb"
        bpy.ops.export_scene.gltf(filepath=str(overlay), export_format="GLB")
        tail, extra = read_glb(overlay)
        for name in ("roadster2.glb", "roadster2-low.glb"):
            append_trim(directory / name, tail, extra, replace_family="roadster_tail_clean_paint")
        for obj in list(collection.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        cache = {}
        for tag in ("fl", "fr", "rl", "rr"):
            photo_static_wheel(collection, "wheel_"+tag, mats, cache)
            photo_wheel_finishes(collection, "wheel_"+tag, -1 if tag.endswith("l") else 1, cache)
        overlay = Path(tmp) / "rims.glb"
        bpy.ops.export_scene.gltf(filepath=str(overlay), export_format="GLB")
        wheels, extra = read_glb(overlay)
        for node in wheels["nodes"]:
            node.setdefault("extras", {})["photoWheelFinish"] = True
        for name in ("roadster2.glb", "roadster2-low.glb"):
            append_trim(directory / name, wheels, extra, replace_family="wheels", already="photoWheelFinish")
        for obj in list(collection.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        add_photo_light_nodes(collection, mats)
        _, _, rear_shadow, diffuser = rear_parts()
        part("lamp_pockets", collection, *merge(front_parts()[1], rear_shadow), mats["roadster_trim"])
        part("diffuser", collection, *diffuser, mats["roadster_carbon"])
        overlay = Path(tmp) / "lamps.glb"
        bpy.ops.export_scene.gltf(filepath=str(overlay), export_format="GLB")
        lamps, extra = read_glb(overlay)
        for node in lamps["nodes"]:
            node.setdefault("extras", {}).update(photoLighting=True, recessedLowerOutlets=True, profiledLowerOutlets=True, photoContouredLowerOutlets=True)
        for name in ("roadster2.glb", "roadster2-low.glb"):
            append_trim(directory / name, lamps, extra, replace_family="lower-outlets", already="photoContouredLowerOutlets")
