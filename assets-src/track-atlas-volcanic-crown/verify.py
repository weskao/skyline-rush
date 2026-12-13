"""Read the three shipped GLB contracts without requiring Blender or Node."""
import argparse
import hashlib
import json
from pathlib import Path
import struct


def check(name):
    root = Path(__file__).resolve().parents[2]
    path = root / "public" / "models" / f"track-atlas-{name}" / f"track-atlas-{name}.glb"
    data = path.read_bytes()
    magic, version, length, chunk, kind = struct.unpack_from("<4sIIII",data)
    assert (magic, version, length, kind) == (b"glTF", 2, len(data), 0x4e4f534a)
    obj = json.loads(data[20:20+chunk])
    nodes = obj["nodes"]
    assert set(obj["scenes"][obj["scene"]]["nodes"]) == set(range(4))
    assert len(nodes) == len(obj["meshes"]) == 4
    assert {n["name"] for n in nodes} == {f"station_{i}" for i in range(4)}
    assert len(obj["materials"]) == 1 and obj["materials"][0].get("alphaMode","OPAQUE") == "OPAQUE"
    assert not obj.get("textures") and not obj.get("images")
    results = []
    for node in sorted(nodes,key=lambda n:n["name"]):
        assert not ({"translation","rotation","scale","matrix","children"} & node.keys())
        primitive, = obj["meshes"][node["mesh"]]["primitives"]
        assert primitive["material"] == 0 and primitive.get("mode",4) == 4
        assert primitive["attributes"].keys() == {"NORMAL","POSITION","COLOR_0"}
        pos = obj["accessors"][primitive["attributes"]["POSITION"]]
        color = obj["accessors"][primitive["attributes"]["COLOR_0"]]
        indices = obj["accessors"][primitive["indices"]]
        lo, hi = pos["min"], pos["max"]
        assert abs(lo[1]) < .00001 and abs(lo[0]+hi[0]) < .00001 and abs(lo[2]+hi[2]) < .00001
        assert 7 < hi[0]-lo[0] < 20 and 0 < hi[1] < 15 and 0 < hi[2]-lo[2] < 15
        assert pos["count"] == color["count"] and indices["count"] % 3 == 0
        triangles = indices["count"] // 3
        assert 0 < triangles < 2500
        results.append({"station":node["name"],"triangles":triangles,
                        "size_m":[round(maximum-minimum,3) for minimum,maximum in zip(lo,hi)]})
    assert sum(s["triangles"] for s in results) < 6000
    return {"track":name,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),"stations":results}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tracks",nargs="*",choices=["volcanic-crown","stormline-megacity","frostbite-canyon"])
    args = parser.parse_args()
    for name in args.tracks:
        print(json.dumps(check(name)))
