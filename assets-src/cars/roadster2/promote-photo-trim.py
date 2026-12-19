"""Export the photo-matched Blender fender, tail and rims into both optimized GLBs.

Use Blender --background --factory-startup --python-exit-code 7 --python
assets-src/cars/roadster2/promote-photo-trim.py. Existing rigs, buffer data, meshopt
and baked KTX2 payloads are preserved; replace only the relevant named meshes.
"""
import copy
import json
import os
import runpy
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE / "build"))
from roadster_materials import make_materials
from roadster_geom import merge, part
from roadster_parts import WELL_OUTER_X, add_diffuser_gate, add_photo_fender_trim, front_parts, plate_free_tail_panels, rear_parts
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


def remove_terminal_export(model, data, nodes):
    """Replace the terminal photo export without leaving its old payload behind."""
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
    physical = (
        model["bufferViews"][i].get("extensions", {}).get("EXT_meshopt_compression", model["bufferViews"][i])
        for i in views
    )
    end = min(view.get("byteOffset", 0) for view in physical)
    for v in model["bufferViews"][:min(views)]:
        for view in (v, v.get("extensions", {}).get("EXT_meshopt_compression")):
            if view is not None and view.get("buffer", 0) == 0:
                assert view.get("byteOffset", 0) + view["byteLength"] <= end, "Retained payload is not before photo export"
    for key, indexes in slices.items():
        del model[key][min(indexes):]
    model["buffers"][1]["byteLength"] = max(
        v.get("byteOffset", 0) + v["byteLength"]
        for v in model["bufferViews"] if v.get("buffer") == 1
    )
    return data[:end]


def recess_wheel_liner(model):
    # Re-seat the original quantized liner without replacing its baked buffers.
    liner = next(n for n in model["nodes"] if n["name"] == "wheel_wells")
    assert liner["translation"][0] == 0 and "rotation" not in liner and "matrix" not in liner
    primitive, = model["meshes"][liner["mesh"]]["primitives"]
    pos = model["accessors"][primitive["attributes"]["POSITION"]]
    assert pos["componentType"] == 5122 and pos["normalized"]
    outer = max(abs(pos["min"][0]), abs(pos["max"][0])) / 32767
    liner["scale"][0] = min(liner["scale"][0], WELL_OUTER_X / outer)
    liner["scale"][1] = min(liner["scale"][1], .86 * liner["scale"][2])


def append_trim(path, parts, extra, replace_family=None, already=None, additions=()):
    model, data = read_glb(path)
    names = {node["name"] for node in parts["nodes"]}
    existing = {n["name"]: i for i, n in enumerate(model["nodes"]) if n.get("name") in names}
    if replace_family:
        assert names - existing.keys() <= set(additions), "Missing original named mesh"
        def is_finished(index):
            if already:
                return model["nodes"][index].get("extras", {}).get(already) is True
            mesh = model["meshes"][model["nodes"][index]["mesh"]]
            return all(model["materials"][p["material"]]["name"].startswith(replace_family)
                       for p in mesh["primitives"])
        done = [is_finished(i) for i in existing.values()]
        if any(done):
            assert all(done) and existing.keys() == names, "Refusing a partially patched family"
            print(f"{path.name}: replacement already applied")
            return
    elif existing:
        assert existing.keys() == names, "Refusing a partially patched GLB"
        print(f"{path.name}: trim already applied")
        return
    if replace_family == "corner-lamps" and existing:
        assert existing.keys() == names, "Refusing a partial lamp assembly"
        data = remove_terminal_export(model, data, set(existing.values()))
    if replace_family == "wheel-and-lamp":
        recess_wheel_liner(model)
        retired = {
            i for i in existing.values()
            if any(model["nodes"][i].get("extras", {}).get(key) for key in
                   ("photoWheelFinish", "profiledLowerOutlets"))
        }
        if retired:
            data = remove_terminal_export(model, data, retired)
    assert len(parts["buffers"]) in (1, 2)
    assert set(parts.get("extensionsUsed", [])) <= set(model.get("extensionsUsed", []))
    assert not parts.get("textures")
    offsets = {key: len(model[key]) for key in ("nodes", "meshes", "materials", "accessors", "bufferViews")}
    src = copy.deepcopy(parts)
    for view in src["bufferViews"]:
        buffer = view.get("buffer", 0)
        offset = len(data) if buffer == 0 else model["buffers"][1]["byteLength"]
        view["byteOffset"] = view.get("byteOffset", 0) + offset
        compressed = view.get("extensions", {}).get("EXT_meshopt_compression")
        if compressed:
            assert compressed["buffer"] == 0 and buffer == 1
            compressed["byteOffset"] = compressed.get("byteOffset", 0) + len(data)
    if len(src["buffers"]) == 2:
        model["buffers"][1]["byteLength"] += src["buffers"][1]["byteLength"]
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
        scene = model["scenes"][model.get("scene", 0)]
        for node in src["nodes"]:
            if node["name"] in existing:
                model["nodes"][existing[node["name"]]] = node
            else:
                scene["nodes"].append(len(model["nodes"]))
                model["nodes"].append(node)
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
    directory = Path(os.environ["ROADSTER_GLB_DIR"]) if "ROADSTER_GLB_DIR" in os.environ else ROOT / "public" / "models" / "cars" / HERE.name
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
        add_photo_light_nodes(collection, mats)
        _, _, rear_shadow, diffuser = rear_parts()
        part("lamp_pockets", collection, *merge(front_parts()[1], rear_shadow), mats["roadster_trim"])
        part("diffuser", collection, *diffuser, mats["roadster_carbon"])
        add_diffuser_gate(collection, mats["roadster_carbon"])
        overlay = Path(tmp) / "wheel-and-lamp.glb"
        optimized = Path(tmp) / "wheel-and-lamp.meshopt.glb"
        bpy.ops.export_scene.gltf(filepath=str(overlay), export_format="GLB")
        subprocess.run(
            ["node", str(HERE / "build" / "pack-photo-trim.mjs"), str(overlay), str(optimized)],
            cwd=ROOT, check=True,
        )
        detail, extra = read_glb(optimized)
        for node in detail["nodes"]:
            if node["name"] in ("diffuser_gate_l", "diffuser_gate_r"):
                # New nodes carry only what append_trim reads (retire + already); the High GLB is at its size cap.
                node["extras"] = {"photoSlidingDiffuserGate": True, "profiledLowerOutlets": True}
                continue
            flags = node.setdefault("extras", {})
            flags.update(photoRoundedWheels=True, photoSweptWheelFit=True, photoSlidingDiffuserGate=True)
            if node["name"].startswith("wheel_"):
                flags["photoWheelFinish"] = True
            else:
                flags.update(photoLighting=True, recessedLowerOutlets=True, profiledLowerOutlets=True,
                             photoContouredLowerOutlets=True)
        for name in ("roadster2.glb", "roadster2-low.glb"):
            append_trim(directory / name, detail, extra, replace_family="wheel-and-lamp", already="photoSlidingDiffuserGate",
                        additions=("diffuser_gate", "diffuser_gate_l", "diffuser_gate_r"))
    finish = runpy.run_path(str(HERE / "finish-photo-body.py"))["update_glb"]
    for name in ("roadster2.glb", "roadster2-low.glb"):
        print(f"{name} with shared finish: {finish(directory / name)} bytes")
