"""Export the two Blender fender trims into both existing optimized GLBs.

Use Blender --background --factory-startup --python-exit-code 7 --python
assets-src/roadster2/promote-photo-trim.py. Existing rigs, buffer data, meshopt
and baked KTX2 payloads are preserved; only two tiny static meshes are added.
"""
import copy
import json
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "build"))
from roadster_materials import make_materials
from roadster_parts import add_photo_fender_trim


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


def append_trim(path, parts, extra):
    model, data = read_glb(path)
    names = {node["name"] for node in parts["nodes"]}
    existing = names.intersection(node.get("name") for node in model["nodes"])
    if existing:
        assert existing == names, "Refusing a partially patched GLB"
        print(f"{path.name}: trim already applied")
        return
    assert len(parts["buffers"]) == 1
    assert not parts.get("extensionsUsed") and not parts.get("textures")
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
        model[key].extend(src[key])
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
    add_photo_fender_trim(collection, make_materials())
    directory = HERE.parent.parent / "public" / "models" / "roadster2"
    with TemporaryDirectory() as tmp:
        overlay = Path(tmp) / "fender.glb"
        bpy.ops.export_scene.gltf(filepath=str(overlay), export_format="GLB")
        trim, extra = read_glb(overlay)
        for name in ("roadster2.glb", "roadster2-low.glb"):
            append_trim(directory / name, trim, extra)
