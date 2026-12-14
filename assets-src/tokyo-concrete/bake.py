"""Tokyo Afterdark concrete PBR set: bakes one seamless 4 m x 4 m formwork-concrete tile (tunnel lining, rail deck) from the
CC0 Poly Haven scan "Concrete Wall 008" and encodes it to KTX2. Same maps, packing, colour spaces and KTX2 settings as
assets-src/neon-pavement/bake.py (that script runs its bake at import, so its helpers are rewritten here, not imported).
Run from the repo root (inputs: $HOME/.cache/skyline-rush/polyhaven, fetched by scripts/assets/fetch_polyhaven.py fetch):

  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-concrete/bake.py -- <png-dir> [--no-encode]

The scan carries its own formwork joints and tie holes (0.68 m x 1.35 m panels) that clash with the 2 m x 2 m panel grid
the tile needs, so `clean_scan` fills them from shifted clean concrete of the same scan; only the pores and mottling stay.
The panel joints (recessed lines) and 4 tie holes per panel are then modelled as a height field that Blender's Bump node
turns into the tangent normal; the same field gives the cavity AO. Water streaks (random plus a drip under every tie hole
and below the horizontal joints) go into base colour, roughness and the damp-streak mask.

Tile maps (one UV repeat = TILE_M in both axes; u, v = world metres / TILE_M), bottom row first (flipY = false):
  basecolor  sRGB    grey scan x per-panel tone x streak darkening, grime in the joints.
  normal     linear  tangent space, OpenGL (+Y = +v): scan detail + joints + tie holes.
  packed     linear  R = ambient occlusion, G = dry roughness, B = damp-streak mask (0 dry .. 1 streak).
Joints lie on u, v = 0 and 0.5, so the edges are joints and the tile repeats without seams. Deterministic: fixed seed.
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(os.path.expanduser("~"), ".cache", "skyline-rush", "polyhaven")
OUT_KTX2 = os.path.join(REPO, "public", "materials", "tokyo-concrete")
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
POS = [a for a in ARGV if not a.startswith("--")]
OUT_PNG = POS[0] if POS else os.path.join(tempfile.gettempdir(), "skyline-rush-tokyo-concrete")

TILE_M, PANEL_M = 4.0, 2.0
SCAN_REPEATS = 2                      # 2 m of scan per repeat (scan is 2.71 m; ~1.36x larger pores, fine concrete)
RESOLUTIONS = (1024, 2048)
FIELD_N = 2048
SEED = 20261205
SCAN = "concrete_wall_008"
FILES = {"diff": "concrete_wall_008_diff_4k.jpg", "nor": "concrete_wall_008_nor_gl_4k.png",
         "rough": "concrete_wall_008_rough_4k.jpg", "ao": "concrete_wall_008_ao_4k.jpg"}
SCAN_JOINT_COLS, SCAN_JOINT_ROWS = (16, 271, 528, 783), (216, 728)   # measured at 1024 px, rows from the bottom
GRADE_SAT, GRADE_TINT, GRADE_ALBEDO = 0.15, (0.97, 0.99, 1.04), 0.2   # mid grey; the runtime tints it dark navy
ROUGH_MEAN = 0.84                     # scan mean after the shift; streaks and joints move the baked mean by under 0.01
BUMP_M = 0.012                        # height field 0..1 spans this many metres
JOINT_DEPTH_M, JOINT_HALF_M = 0.006, 0.008
HOLE_DEPTH_M, HOLE_R_M = 0.010, 0.020
HOLES_M = (0.45, 1.55)                # tie hole offsets inside a panel, both axes: 4 per panel


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lowpass(a, cycles_u, cycles_v=None):
    """Periodic Gaussian blur of an (h, w, c) array keeping variation slower than the given cycles per tile."""
    f = np.fft.fftfreq(a.shape[0], 1 / a.shape[0])
    k = np.exp(-((f[None, :] / cycles_u) ** 2 + (f[:, None] / (cycles_v or cycles_u)) ** 2))[..., None]
    return np.fft.ifft2(np.fft.fft2(a, axes=(0, 1)) * k, axes=(0, 1)).real


def periodic_noise(rng, n, cycles_u, cycles_v):
    """Zero-mean unit-variance noise exactly periodic in both axes; [v, u]."""
    z = lowpass(rng.standard_normal((n, n, 1)), cycles_u, cycles_v)[..., 0]
    return (z - z.mean()) / z.std()


def srgb_to_linear(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


# ---------------------------------------------------------------- scan preparation (numpy)
def load(key):
    """One scan map as float32 (h, w, 3), bottom row first, raw (encoded) values."""
    img = bpy.data.images.load(os.path.join(CACHE, SCAN, FILES[key]), check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[..., :3]


def box(a, k=4):
    n = a.shape[0] // k
    return a.reshape(n, k, n, k, a.shape[2]).mean((1, 3))


def clean_scan(maps, lum):
    """Fill the scan's own joints and tie holes (mask bands + dark round spots) from shifted clean concrete."""
    n = lum.shape[0]
    idx = np.arange(n)
    near = lambda xs, w: np.any([np.abs(((idx - x + n // 2) % n) - n // 2) <= w for x in xs], 0)
    bands = lambda w: near(SCAN_JOINT_COLS, w)[None, :] | near(SCAN_JOINT_ROWS, w)[:, None]
    hp = (lum - lowpass(lum[..., None], 40)[..., 0]) * ~bands(16)   # dark compact spots outside the joints
    spots, m = [], hp.copy()
    while True:
        y, x = np.unravel_index(np.argmin(m), m.shape)
        if m[y, x] > -7 * hp.std():
            break
        spots.append((y, x))
        m[max(0, y - 20):y + 21, max(0, x - 20):x + 21] = 0
    yy, xx = np.mgrid[:n, :n]

    def mask(extra):
        out = bands(14 + extra)
        for y, x in spots:
            out |= (np.minimum(abs(yy - y), n - abs(yy - y)) ** 2 + np.minimum(abs(xx - x), n - abs(xx - x)) ** 2) < (22 + extra) ** 2
        return out

    fill, core = mask(10), lowpass(mask(4)[..., None].astype(np.float32), 60)[..., 0:1]
    out, left = maps.copy(), fill.copy()
    shifts = sorted(((dy, dx) for dy in range(-320, 321, 64) for dx in range(-320, 321, 64) if dy or dx), key=lambda t: (abs(t[0]) + abs(t[1]), t))
    for dy, dx in shifts:
        take = left & ~np.roll(fill, (-dy, -dx), (0, 1))
        out[take] = np.roll(maps, (-dy, -dx), (0, 1))[take]
        left &= ~take
    assert not left.any(), "unfilled scan pixels"
    return maps * (1 - np.clip(core, 0, 1)) + out * np.clip(core, 0, 1), len(spots)


def prepare_scan():
    diff, nor = box(srgb_to_linear(load("diff"))), box(load("nor") * 2 - 1)
    rough, ao = box(load("rough")[..., :1]), box(load("ao")[..., :1])
    stack, spots = clean_scan(np.concatenate([diff, nor, rough, ao], 2), diff[..., 1])
    diff, nor, rough, ao = stack[..., :3], stack[..., 3:6], stack[..., 6:7], stack[..., 7:8]
    length = np.linalg.norm(nor, axis=2, keepdims=True)
    rough = np.clip((rough ** 4 + 0.5 * (1 - length) / np.maximum(length, 0.1)) ** 0.25, 0, 1)   # Toksvig, as neon-pavement
    nor = nor / np.maximum(length, 1e-4)
    diff = np.clip(diff * (diff.mean((0, 1)) / np.maximum(lowpass(diff, 4), 1e-4)) ** 0.6, 0, None)   # flatten the scan's stains
    lum = diff @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    scan_mean = float(lum.mean())
    grey = (lum[..., None] + GRADE_SAT * (diff - lum[..., None])) * np.array(GRADE_TINT, np.float32) * (GRADE_ALBEDO / scan_mean)
    rough = np.clip(rough + (ROUGH_MEAN - rough.mean()), 0, 1)
    return np.clip(grey, 0, 1), nor * 0.5 + 0.5, rough, np.clip(ao, 0, 1), scan_mean, spots


# ---------------------------------------------------------------- modelled detail: joints, tie holes, streaks
def tile_fields(n=FIELD_N):
    """misc: R colour factor / 1.5, G damp-streak mask, B roughness offset * 0.5 + 0.5; aux: R height 0..1, G cavity AO; [v, u]."""
    rng = np.random.default_rng(SEED)
    c = (np.arange(n) + 0.5) / n * TILE_M
    u, v = np.broadcast_to(c[None, :], (n, n)), np.broadcast_to(c[:, None], (n, n))
    x, y = u % PANEL_M, v % PANEL_M                                    # position inside the panel
    pd = lambda a: np.minimum(a, PANEL_M - a)                          # distance to the panel edge (periodic)
    joint_d = np.minimum(pd(x), pd(y))
    groove = 1 - smoothstep(0, JOINT_HALF_M, joint_d)
    hx = np.minimum(abs(x - HOLES_M[0]), abs(x - HOLES_M[1]))
    hy = np.minimum(abs(y - HOLES_M[0]), abs(y - HOLES_M[1]))
    hole = 1 - smoothstep(HOLE_R_M - 0.003, HOLE_R_M + 0.002, np.hypot(hx, hy))
    height = 1 - (groove * JOINT_DEPTH_M + hole * HOLE_DEPTH_M) / BUMP_M
    cavity = np.clip(1 - 1.6 * lowpass((0.55 * groove + 0.8 * hole)[..., None], 80)[..., 0], 0.25, 1)
    # water: random vertical streaks, a drip below every tie hole, a seep below each horizontal joint
    gate = smoothstep(-0.4, 0.8, periodic_noise(rng, n, 3, 3))
    streak = smoothstep(1.0, 2.0, periodic_noise(rng, n, 55, 2)) * gate * 0.8
    for ty in HOLES_M:
        below = (ty - y) % PANEL_M                                     # metres down from that hole row
        for tx in HOLES_M:
            w = 0.010 + 0.006 * np.clip(periodic_noise(rng, n, 6, 6), -1, 1)
            streak = np.maximum(streak, np.exp(-((x - tx) / np.maximum(w, 0.004)) ** 2) * np.exp(-below / 0.45) * 0.9 * (below < 1.2))
    seep = np.exp(-((PANEL_M - y) % PANEL_M / 0.10)) * 0.5 * smoothstep(-0.2, 0.9, periodic_noise(rng, n, 25, 3))
    streak = np.clip(np.maximum(streak, seep), 0, 1)
    panel = (1 + 0.05 * rng.standard_normal((2, 2)))[(v // PANEL_M).astype(int) % 2, (u // PANEL_M).astype(int) % 2]
    drift = 1 + 0.04 * periodic_noise(rng, n, 2, 2)
    colour = panel * drift * (1 - 0.32 * streak) * (1 - 0.35 * groove) * (1 - 0.3 * hole)
    rough_off = 0.03 * (panel - 1) / 0.05 - 0.12 * streak + 0.05 * groove - 0.02 * periodic_noise(rng, n, 3, 3)
    misc = np.stack([colour / 1.5, streak, rough_off * 0.5 + 0.5], -1)
    aux = np.stack([height, cavity, np.zeros_like(height)], -1)
    return misc.astype(np.float32), aux.astype(np.float32), streak


# ---------------------------------------------------------------- Blender material + bake
def float_image(name, arr):
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = arr[..., :3]
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())   # not packed: rerun this script to refill the inputs
    return img


def build_material(maps):
    mat = bpy.data.materials.new("tokyo_concrete")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    lk = nt.links.new

    def node(kind, **props):
        n = nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def tex(img, coord):
        n = node("ShaderNodeTexImage", image=img, interpolation="Linear", extension="REPEAT")
        lk(coord, n.inputs["Vector"])
        return n.outputs["Color"]

    def sep(socket):
        n = node("ShaderNodeSeparateColor")
        lk(socket, n.inputs["Color"])
        return n.outputs

    def mul(a, b):
        n = node("ShaderNodeMath", operation="MULTIPLY")
        lk(a, n.inputs[0])
        lk(b, n.inputs[1]) if not isinstance(b, float) else setattr(n.inputs[1], "default_value", b)
        return n.outputs[0]

    uv = node("ShaderNodeTexCoord").outputs["UV"]
    scan_map = node("ShaderNodeMapping")
    scan_map.inputs["Scale"].default_value = (SCAN_REPEATS, SCAN_REPEATS, 1)
    lk(uv, scan_map.inputs["Vector"])
    diff, nor, rough, ao = (tex(maps[k], scan_map.outputs["Vector"]) for k in ("diff", "nor", "rough", "ao"))
    colour, streak, rough_off = sep(tex(maps["misc"], uv))[:3]
    height, cavity = sep(tex(maps["aux"], uv))[:2]
    scale = node("ShaderNodeVectorMath", operation="SCALE")
    lk(diff, scale.inputs[0])
    lk(mul(colour, 1.5), scale.inputs[3])
    dry = node("ShaderNodeMath", operation="ADD", use_clamp=True)
    lk(sep(rough)[0], dry.inputs[0])
    off = node("ShaderNodeMath", operation="MULTIPLY_ADD")
    lk(rough_off, off.inputs[0])
    off.inputs[1].default_value, off.inputs[2].default_value = 2.0, -1.0
    lk(off.outputs[0], dry.inputs[1])
    packed = node("ShaderNodeCombineColor")
    lk(mul(sep(ao)[0], cavity), packed.inputs["Red"])
    lk(dry.outputs[0], packed.inputs["Green"])
    lk(streak, packed.inputs["Blue"])
    nmap = node("ShaderNodeNormalMap", space="TANGENT", uv_map="UVMap")
    lk(nor, nmap.inputs["Color"])
    bump = node("ShaderNodeBump")                      # joints and tie holes: the height field becomes normals
    bump.inputs["Distance"].default_value = BUMP_M
    lk(height, bump.inputs["Height"])
    lk(nmap.outputs["Normal"], bump.inputs["Normal"])
    bsdf = node("ShaderNodeBsdfPrincipled")
    lk(scale.outputs["Vector"], bsdf.inputs["Base Color"])
    lk(bump.outputs["Normal"], bsdf.inputs["Normal"])
    out = node("ShaderNodeOutputMaterial")
    lk(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, {"base": scale.outputs["Vector"], "packed": packed.outputs["Color"]}, bsdf, out, nt


def bake_all(sockets, bsdf, out, nt, plane):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device, scene.cycles.samples = "CPU", 32
    scene.render.bake.margin = 2
    emit, target = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeTexImage")
    nt.nodes.active = target
    plane.select_set(True)
    bpy.context.view_layer.objects.active = plane
    os.makedirs(OUT_PNG, exist_ok=True)
    paths, images = {}, {}
    for res in RESOLUTIONS:
        for name, socket, space in (("basecolor", sockets["base"], "sRGB"), ("packed", sockets["packed"], "Non-Color"),
                                    ("normal", None, "Non-Color")):
            img = bpy.data.images.new(f"{name}_{res}", res, res, alpha=False)
            img.colorspace_settings.name = space
            target.image = img
            if socket is not None:
                nt.links.new(socket, emit.inputs["Color"])
                nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
                bpy.ops.object.bake(type="EMIT")
            else:
                nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
                bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT", normal_r="POS_X", normal_g="POS_Y", normal_b="POS_Z")
            path = os.path.join(OUT_PNG, f"{name}_{res}.png")
            img.filepath_raw, img.file_format = path, "PNG"
            img.save()
            paths[(name, res)], images[(name, res)] = path, img
    return paths, images


def baked_stats(images, res=1024):
    """Measured on the baked output: what the runtime will actually sample."""
    px = lambda key: np.array(images[(key, res)].pixels[:], np.float32).reshape(res, res, 4)
    base, packed = srgb_to_linear(px("basecolor")[..., :3]), px("packed")
    g = packed[..., 1]
    return {"bakedAlbedo": round(float((base @ np.array([0.2126, 0.7152, 0.0722])).mean()), 4),
            "roughness": [round(float(x), 3) for x in (np.percentile(g, 5), g.mean(), np.percentile(g, 95))],
            "streakCoverage": round(float((packed[..., 2] > 0.5).mean()), 4), "aoMean": round(float(packed[..., 0].mean()), 3)}


def encode(paths):
    """PNG -> KTX2: UASTC + zstd, full mip chain, DFD transfer function set explicitly (as neon-pavement)."""
    os.makedirs(OUT_KTX2, exist_ok=True)
    files = []
    for (name, res), png in paths.items():
        out = os.path.join(OUT_KTX2, f"concrete_{name}_{ {1024: '1k', 2048: '2k'}[res] }.ktx2")
        srgb = name == "basecolor"
        cmd = ["toktx", "--t2", "--encode", "uastc", "--uastc_quality", "3", "--zcmp", "19", "--genmipmap",
               "--lower_left_maps_to_s0t0", "--assign_oetf", "srgb" if srgb else "linear",
               "--assign_primaries", "bt709" if srgb else "none", "--uastc_rdo_l", "0.5" if name == "normal" else "1.0"]
        subprocess.run(cmd + [out, png], check=True)
        data = open(out, "rb").read()
        files.append({"map": {"basecolor": "baseColor"}.get(name, name), "resolution": res, "url": os.path.relpath(out, os.path.join(REPO, "public")),
                      "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "colorSpace": "srgb" if srgb else "linear"})
    return files


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0   # no .blend1 backup next to the master
    sources = json.load(open(os.path.join(CACHE, "sources.json")))
    inputs = {}
    for fname in FILES.values():
        listed = next(f for f in sources["files"] if f["path"] == f"{SCAN}/{fname}")
        digest = sha256(os.path.join(CACHE, SCAN, fname))
        assert digest == listed["sha256"], f"{fname}: cache differs from sources.json"
        inputs[fname] = digest
    diff, nor, rough, ao, scan_mean, spots = prepare_scan()
    misc, aux, streak = tile_fields()
    maps = {"diff": float_image("scan_diff", diff), "nor": float_image("scan_nor", nor), "rough": float_image("scan_rough", rough),
            "ao": float_image("scan_ao", ao), "misc": float_image("field_misc", misc), "aux": float_image("field_aux", aux)}
    bpy.ops.mesh.primitive_plane_add(size=TILE_M)
    plane = bpy.context.active_object
    plane.name = "concrete_tile_4m"
    mat, sockets, bsdf, out, nt = build_material(maps)
    plane.data.materials.append(mat)
    paths, images = bake_all(sockets, bsdf, out, nt, plane)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    stats = {"scanAlbedo": round(scan_mean, 4), "gradedAlbedo": GRADE_ALBEDO, "scanSpotsRemoved": spots, **baked_stats(images)}
    for img in images.values():   # baked results live in the PNGs / KTX2, not in the master
        bpy.data.images.remove(img)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "tokyo-concrete.blend"), compress=True)
    if "--no-encode" in ARGV:
        print("SUMMARY", json.dumps(stats))
        return
    print("SUMMARY", json.dumps({**stats, "scan": SCAN, "authors": sources["assets"][SCAN]["authors"], "inputSha256": inputs, "files": encode(paths)}, indent=1))


main()
