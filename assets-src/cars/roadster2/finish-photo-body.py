"""Apply the photographed Roadster's surface finish without repacking GLB geometry or textures.

Usage: python3 assets-src/cars/roadster2/finish-photo-body.py PATH.glb [PATH-low.glb]
Call after the wheel/fender/tail overlay and before regenerating manifest hashes.
"""
import argparse
import json
from pathlib import Path
import struct

FINISH = json.loads(Path(__file__).with_name("body-finish.json").read_text())
MATERIALS = {
    "roadster_paint": "paint",
    "roadster_tail_clean_paint": "paint",
    "roadster_glass": "glass",
    "roadster_carbon": "carbon",
}
REQUIRED = {"roadster_paint", "roadster_glass", "roadster_carbon"}


def apply_finish_to_blender(materials):
    """Set the same BSDF inputs for an editable Blender build."""
    for name, key in MATERIALS.items():
        if name not in materials:
            continue
        finish = FINISH[key]
        shader = next(n for n in materials[name].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        shader.inputs["Metallic"].default_value = finish["metalness"]
        shader.inputs["Roughness"].default_value = finish["roughness"]
        if "clearcoat" in finish:
            shader.inputs["Coat Weight"].default_value = finish["clearcoat"]
            shader.inputs["Coat Roughness"].default_value = finish["clearcoatRoughness"]
        if "linear" in finish:
            shader.inputs["Base Color"].default_value = finish["linear"]
    return materials


def update_materials(doc):
    found = set()
    for mat in doc["materials"]:
        name = mat.get("name")
        if name not in MATERIALS:
            continue
        found.add(name)
        finish = FINISH[MATERIALS[name]]
        pbr = mat.setdefault("pbrMetallicRoughness", {})
        pbr["metallicFactor"] = finish["metalness"]
        pbr["roughnessFactor"] = finish["roughness"]
        if "linear" in finish:
            pbr["baseColorFactor"] = finish["linear"]
        if "clearcoat" in finish:
            coat = mat.setdefault("extensions", {}).setdefault("KHR_materials_clearcoat", {})
            coat["clearcoatFactor"] = finish["clearcoat"]
            coat["clearcoatRoughnessFactor"] = finish["clearcoatRoughness"]
    if not REQUIRED <= found:
        raise ValueError("This is not a Roadster GLB; missing " + ", ".join(sorted(REQUIRED - found)))
    used = doc.setdefault("extensionsUsed", [])
    if "KHR_materials_clearcoat" not in used:
        used.append("KHR_materials_clearcoat")


def update_glb(path):
    data = path.read_bytes()
    magic, version, size, json_len, tag = struct.unpack_from("<4sIII4s", data)
    if (magic, version, size, tag) != (b"glTF", 2, len(data), b"JSON"):
        raise ValueError(f"Unsupported GLB: {path}")
    start = 20 + json_len
    doc = json.loads(data[20:start])
    update_materials(doc)
    chunk = json.dumps(doc, separators=(",", ":")).encode()
    chunk += b" " * (-len(chunk) % 4)
    rest = data[start:]
    packed = struct.pack("<4sIII4s", magic, version, 20 + len(chunk) + len(rest), len(chunk), tag) + chunk + rest
    if packed != data:
        tmp = path.with_suffix(".finish-tmp")
        tmp.write_bytes(packed)
        tmp.replace(path)
    return len(packed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("glb", type=Path, nargs="+")
    for path in parser.parse_args().glb:
        print(f"{path}: {update_glb(path)} bytes")
