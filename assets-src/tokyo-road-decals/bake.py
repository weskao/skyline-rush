"""Tokyo Afterdark road-furniture decal atlas: four pieces modelled as real geometry in Blender (procedural, no
downloads: licence = the project's own work), viewed straight down and baked orthographically into one 1024 x 1024
atlas of 2 x 2 cells of 512 px. Run from the repo root:

  "$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-road-decals/bake.py -- <png-dir> [--no-encode]

Cells (viewed as a normal image; v grows upward, KTX2 row 0 = bottom row = v 0, flipY = false):
  manhole (top left) | grate (top right)
  joint  (bottom left) | patch (bottom right)
Each piece gets its own pixels-per-metre so it fills its cell with a margin of >= MARGIN px; atlas.json records the tight
content rectangle (alpha > 0.5) of every piece and its size in metres [u extent, v extent].
Maps: basecolor sRGB RGBA (alpha = coverage, albedo x ambient occlusion), normal linear OpenGL tangent space from the
modelled relief (flat 128,128,255 where alpha is 0). Deterministic: fixed seed. Z is up; the camera looks down -Z with
image right = +X and image up = +Y, so the world-space geometry normal x, y is the tangent-space normal directly.
"""
import hashlib
import json
import math
import os
import subprocess
import sys
import tempfile

import bmesh
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT_KTX2 = os.path.join(REPO, "public", "materials", "tokyo-road-decals")
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
POS = [a for a in ARGV if not a.startswith("--")]
OUT_PNG = POS[0] if POS else os.path.join(tempfile.gettempdir(), "skyline-rush-tokyo-road-decals")
MASTER = os.path.join(HERE, "tokyo-road-decals.blend")

ATLAS, CELL, MARGIN, CONTENT = 1024, 512, 16, 476   # content px of the longest side: leaves 18 px on each side
SAMPLES, SEED = 64, 20261205
rng = np.random.RandomState(SEED)

# name: (cell column, cell row from the bottom, longest side in metres, world offset of the piece)
PIECES = {"manhole": (0, 1, 1.0, (0, 0)), "grate": (1, 1, 1.0, (10, 0)),
          "joint": (0, 0, 3.5, (20, 0)), "patch": (1, 0, 2.4, (30, 0))}
MATS = {}   # material -> (albedo rgb linear, noise variation)


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


# ---------------------------------------------------------------- materials (rebuilt per pass: albedo x AO / normal)
def material(name, rgb, var=0.18):
    m = bpy.data.materials.new(name)
    MATS[m] = (rgb, var)
    return m


def build(m, mode):
    rgb, var = MATS[m]
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    new = lambda t, **kw: nt.nodes.new(t)
    out, emit = new("ShaderNodeOutputMaterial"), new("ShaderNodeEmission")
    nt.links.new(emit.outputs[0], out.inputs[0])
    if mode == "normal":
        geo, vm = new("ShaderNodeNewGeometry"), new("ShaderNodeVectorMath")
        vm.operation = "MULTIPLY_ADD"
        vm.inputs[1].default_value = (0.5, 0.5, 0.5)
        vm.inputs[2].default_value = (0.5, 0.5, 0.5)
        nt.links.new(geo.outputs["Normal"], vm.inputs[0])
        nt.links.new(vm.outputs[0], emit.inputs["Color"])
        return
    geo, noise, mix, ao, mad = (new("ShaderNodeNewGeometry"), new("ShaderNodeTexNoise"), new("ShaderNodeMix"),
                                new("ShaderNodeAmbientOcclusion"), new("ShaderNodeVectorMath"))
    noise.inputs["Scale"].default_value = 45.0
    noise.inputs["Detail"].default_value = 6.0
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*rgb, 1)
    mix.inputs["B"].default_value = (*(c * (1 - var) for c in rgb), 1)
    nt.links.new(geo.outputs["Position"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], mix.inputs["Factor"])
    ao.inputs["Distance"].default_value = 0.035
    ao.samples = 16
    mad.operation = "MULTIPLY_ADD"   # AO is kept at 25 % so crevices read dark, not black
    mad.inputs[1].default_value = (0.75,) * 3
    mad.inputs[2].default_value = (0.25,) * 3
    nt.links.new(ao.outputs["Color"], mad.inputs[0])
    mul = new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    nt.links.new(mix.outputs["Result"], mul.inputs["A"])
    nt.links.new(mad.outputs[0], mul.inputs["B"])
    nt.links.new(mul.outputs["Result"], emit.inputs["Color"])


# ---------------------------------------------------------------- geometry builders
class Part:
    """One object: prisms (outline polygon extruded between two heights) in one material, optional bevel."""
    def __init__(self, name, mat, origin, bevel=0.003):
        self.name, self.mat, self.origin, self.bevel = name, mat, origin, bevel
        self.bm = bmesh.new()

    def prism(self, pts, z0, z1):
        top = [self.bm.verts.new((x, y, z1)) for x, y in pts]
        bot = [self.bm.verts.new((x, y, z0)) for x, y in pts]
        n = len(pts)
        self.bm.faces.new(top)
        self.bm.faces.new(bot[::-1])
        for i in range(n):
            j = (i + 1) % n
            self.bm.faces.new((bot[i], bot[j], top[j], top[i]))

    def rect(self, x0, y0, x1, y1, z0, z1):
        self.prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1)

    def disc(self, cx, cy, r, z0, z1, n=48):
        self.prism([(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)], z0, z1)

    def ring(self, r0, r1, z0, z1, n=96, a0=0.0, a1=2 * math.pi):
        """Full annulus as a closed quad ring (no seam); a partial a0..a1 is one arc-outline prism."""
        if abs(a1 - a0 - 2 * math.pi) > 1e-9:
            ang = [a0 + (a1 - a0) * k / n for k in range(n + 1)]
            return self.prism([(r1 * math.cos(a), r1 * math.sin(a)) for a in ang] + [(r0 * math.cos(a), r0 * math.sin(a)) for a in ang[::-1]], z0, z1)
        ang = [a0 + 2 * math.pi * k / n for k in range(n)]
        V = {(r, z): [self.bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in ang] for r in (r0, r1) for z in (z0, z1)}
        for i in range(n):
            j = (i + 1) % n
            for ra, rb, za, zb in ((r0, r1, z1, z1), (r1, r0, z0, z0), (r1, r1, z0, z1), (r0, r0, z1, z0)):
                self.bm.faces.new((V[(ra, za)][i], V[(ra, za)][j], V[(rb, zb)][j], V[(rb, zb)][i]))

    def finish(self, collection, extra_mods=()):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        ob = bpy.data.objects.new(self.name, mesh)
        ob.location = (*self.origin, 0)
        ob.data.materials.append(self.mat)
        collection.objects.link(ob)
        for mod in extra_mods:
            mod(ob)
        if self.bevel:
            b = ob.modifiers.new("bevel", "BEVEL")
            b.width, b.segments, b.limit_method = self.bevel, 2, "ANGLE"
        return ob


def hex_pts(cx, cy, r, n=6):
    return [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


# ---------------------------------------------------------------- the four pieces
def manhole(col, o):
    iron, dark, concrete = material("cast_iron", (0.11, 0.105, 0.10)), material("cast_iron_dark", (0.03, 0.03, 0.03)), \
        material("collar_concrete", (0.17, 0.165, 0.16), 0.3)
    c = Part("manhole_collar", concrete, o, 0.004)
    c.ring(0.45, 0.50, -0.05, 0.010)   # thin concrete collar, top at +10 mm
    c.finish(col)
    f = Part("manhole_frame", iron, o, 0.004)
    f.ring(0.38, 0.45, -0.05, 0.004)   # frame top 6 mm below the collar
    f.finish(col)
    u = Part("manhole_underlay", dark, o, 0)
    u.disc(0, 0, 0.40, -0.09, -0.06)
    u.finish(col)
    cover = Part("manhole_cover", iron, o, 0.003)
    cover.disc(0, 0, 0.375, -0.03, 0.002, 96)
    for a in range(48):   # radial tread ribs on the outer band
        a0, a1 = math.radians(a * 7.5 + 1.2), math.radians(a * 7.5 + 5.2)
        r0, r1 = 0.265, 0.368
        cover.prism([(r0 * math.cos(a0), r0 * math.sin(a0)), (r1 * math.cos(a0), r1 * math.sin(a0)),
                     (r1 * math.cos(a1), r1 * math.sin(a1)), (r0 * math.cos(a1), r0 * math.sin(a1))], 0.0, 0.009)
    cover.ring(0.368, 0.375, 0.0, 0.009)
    cover.ring(0.242, 0.262, 0.0, 0.009)
    cover.ring(0.190, 0.202, 0.0, 0.007)
    cover.ring(0.050, 0.064, 0.0, 0.009)
    for ix in range(-5, 6):   # raised studs in the field
        for iy in range(-5, 6):
            x, y = ix * 0.036 + (0.018 if iy % 2 else 0), iy * 0.032
            if math.hypot(x, y) < 0.172 and math.hypot(x, y) > 0.075 and not (abs(abs(x) - 0.10) < 0.03 and abs(y) < 0.05):
                cover.prism(hex_pts(x, y, 0.011, 8), 0.0, 0.007)
    cutters = []

    def holes(ob):
        for sx in (-1, 1):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(o[0] + sx * 0.10, o[1], 0))
            cut = bpy.context.active_object
            cut.scale = (0.022, 0.07, 0.4)
            cut.hide_render = True
            cut.hide_viewport = True
            mod = ob.modifiers.new("pick_hole", "BOOLEAN")
            mod.operation, mod.object, mod.solver = "DIFFERENCE", cut, "EXACT"
            cutters.append(cut)
    cover.finish(col, [holes])
    for cut in cutters:
        for c2 in list(cut.users_collection):
            c2.objects.unlink(cut)
        col.objects.link(cut)


def grate(col, o):
    frame, bars, dark = material("grate_frame", (0.17, 0.165, 0.16)), material("grate_bars", (0.25, 0.25, 0.26), 0.25), \
        material("grate_pit", (0.012, 0.012, 0.013))
    u = Part("grate_pit", dark, o, 0)
    u.rect(-0.5, -0.25, 0.5, 0.25, -0.12, -0.08)
    u.finish(col)
    f = Part("grate_frame", frame, o, 0.004)
    for r in ((-0.5, -0.25, 0.5, -0.215), (-0.5, 0.215, 0.5, 0.25), (-0.5, -0.25, -0.465, 0.25), (0.465, -0.25, 0.5, 0.25)):
        f.rect(*r, -0.04, 0.012)
    f.finish(col)
    b = Part("grate_bars", bars, o, 0.003)
    y = -0.2
    while y < 0.2:   # long bars along the 1 m side, 12 mm wide on a 30 mm pitch
        b.rect(-0.465, y - 0.006, 0.465, y + 0.006, -0.04, 0.010)
        y += 0.03
    for x in (-0.31, 0.0, 0.31):   # cross ties, a little lower than the bars
        b.rect(x - 0.008, -0.215, x + 0.008, 0.215, -0.04, 0.006)
    b.finish(col)


def joint(col, o):
    steel, angle, bolt, gap = material("joint_plate", (0.25, 0.25, 0.26), 0.3), material("joint_angle", (0.20, 0.20, 0.21), 0.3), \
        material("joint_bolt", (0.30, 0.30, 0.31), 0.2), material("joint_gap", (0.012, 0.012, 0.012))
    L, P, H = 3.5, 0.175, 1.75
    u = Part("joint_gap", gap, o, 0)
    u.rect(-H, -0.175, H, 0.175, -0.06, -0.03)
    u.finish(col)
    clampx = lambda x: max(-H, min(H, x))
    for name, sgn, shift in (("joint_plate_a", 1, 0.5), ("joint_plate_b", -1, 0.0)):
        pts = [(-H, -0.15 * sgn), (H, -0.15 * sgn)]   # outer edge, then the finger edge walked from +x to -x
        pts += [(H, -0.06 * sgn)]
        k = int(L / P) + 1
        for i in range(k, -1, -1):
            xc = -H + P * (i + shift)
            for dx, y in ((0.039, -0.06 * sgn), (0.030, 0.05 * sgn), (-0.030, 0.05 * sgn), (-0.039, -0.06 * sgn)):
                pts.append((clampx(xc + dx), y))
        pts += [(-H, -0.06 * sgn)]
        dedup = [p for i, p in enumerate(pts) if p != pts[i - 1]]
        pl = Part(name, steel, o, 0.004)
        pl.prism(dedup, -0.04, 0.012)
        pl.finish(col)
    a = Part("joint_edge_angles", angle, o, 0.004)
    a.rect(-H, 0.15, H, 0.175, -0.04, 0.017)
    a.rect(-H, -0.175, H, -0.15, -0.04, 0.017)
    a.finish(col)
    b = Part("joint_bolts", bolt, o, 0.002)
    for i in range(10):
        x = -H + 0.175 + i * 0.35
        b.prism(hex_pts(x, -0.105, 0.019), 0.012, 0.022)
        b.prism(hex_pts(x + 0.175, 0.105, 0.019), 0.012, 0.022)
    b.finish(col)


def patch(col, o):
    body, tar, crack = material("patch_asphalt", (0.028, 0.028, 0.03), 0.12), material("patch_tar", (0.012, 0.012, 0.013), 0.4), \
        material("patch_crack", (0.010, 0.010, 0.011), 0.3)
    n, a, b = 360, 1.17, 0.77
    th = np.linspace(0, 2 * math.pi, n, endpoint=False)
    # superellipse (rounded rectangle) with a periodic, irregular outline
    r = 1.0 / (np.abs(np.cos(th) / a) ** 8 + np.abs(np.sin(th) / b) ** 8) ** (1 / 8)
    wob = sum(rng.uniform(0.004, 0.012) * np.sin(k * th + rng.uniform(0, 6.3)) for k in range(2, 14))
    outer = np.stack([(r + wob) * np.cos(th), (r + wob) * np.sin(th)], 1)
    bandw = 0.075 + 0.030 * np.sin(3 * th + 1.0) + 0.02 * np.sin(7 * th + 4.0) + 0.012 * np.sin(13 * th)
    tang = np.roll(outer, -1, 0) - np.roll(outer, 1, 0)
    nrm = np.stack([tang[:, 1], -tang[:, 0]], 1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    inner = outer - nrm * bandw[:, None]
    bd = Part("patch_body", body, o, 0.002)
    bd.prism([tuple(p) for p in inner], -0.01, 0.002)
    bd.finish(col)
    band = Part("patch_tar_band", tar, o, 0)
    rings = [outer + (inner - outer) * (k / 4) for k in range(5)]
    V = [[band.bm.verts.new((*p, 0.006 if k in (0, 4) else 0.0035 + 0.002 * (k % 2))) for p in rg] for k, rg in enumerate(rings)]
    for k in range(4):
        for i in range(n):
            j = (i + 1) % n
            band.bm.faces.new((V[k][i], V[k][j], V[k + 1][j], V[k + 1][i]))
    skirt = [band.bm.verts.new((*p, -0.01)) for p in outer]
    for i in range(n):
        j = (i + 1) % n
        band.bm.faces.new((skirt[i], skirt[j], V[0][j], V[0][i]))

    def rough(ob):
        tex = bpy.data.textures.new("tar_noise", "CLOUDS")
        tex.noise_scale = 0.05
        d = ob.modifiers.new("tar_rough", "DISPLACE")
        d.texture, d.strength, d.mid_level = tex, 0.004, 0.5
    band.finish(col, [rough])
    cr = Part("patch_sealed_cracks", crack, o, 0.002)

    def ribbon(p, w=0.014, h=0.005):
        for (x0, y0), (x1, y1) in zip(p[:-1], p[1:]):
            if (x1 / 1.0) ** 2 + (y1 / 0.62) ** 2 > 1:   # cracks stay inside the sealed body
                break
            dx, dy = x1 - x0, y1 - y0
            ln = math.hypot(dx, dy)
            nx, ny = -dy / ln * w / 2, dx / ln * w / 2
            cr.prism([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], -0.002, h)

    def walk(x, y, ang, steps, step=0.07):
        pts = [(x, y)]
        for _ in range(steps):
            ang += rng.uniform(-0.55, 0.55)
            x, y = x + step * math.cos(ang), y + step * math.sin(ang)
            pts.append((x, y))
        return pts
    main = walk(-0.8, -0.2, 0.25, 22)
    ribbon(main)
    ribbon(walk(*main[9], 1.2, 8), 0.011)
    ribbon(walk(*main[15], -0.9, 4), 0.011)
    ribbon(walk(0.5, 0.5, -2.0, 7), 0.013)
    cr.finish(col)


# ---------------------------------------------------------------- render
def setup_scene():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = False
    sc.cycles.filter_width = 1.0
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = CELL
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.look = "None"
    sc.view_settings.exposure, sc.view_settings.gamma = 0.0, 1.0
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.clip_start, cam.data.clip_end = 0.1, 10
    cam.rotation_euler = (0, 0, 0)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc, cam


def render_cells(sc, cam, cols, mode, png_dir):
    for m in MATS:
        build(m, mode)
    sc.view_settings.view_transform = "Standard" if mode == "color" else "Raw"
    out = {}
    for name, (_, _, side, (ox, oy)) in PIECES.items():
        for n2, col in cols.items():
            col.hide_render = n2 != name
        cam.location = (ox, oy, 2)
        cam.data.ortho_scale = CELL / (CONTENT / side)
        path = os.path.join(png_dir, f"cell_{mode}_{name}.png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        out[name] = load_png(path)
    for col in cols.values():
        col.hide_render = False
    return out


def load_png(path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)   # bottom row first


def save_png(px, path):
    h, w = px.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.ascontiguousarray(px, np.float32).ravel())
    img.filepath_raw, img.file_format = path, "PNG"
    img.save()
    bpy.data.images.remove(img)


def dilate(rgb, alpha, passes=8):
    """Bleed edge colour into alpha 0 texels so mips and filtering never pull in black."""
    rgb, known = rgb.copy(), alpha > 0.02
    for _ in range(passes):
        acc, cnt = np.zeros_like(rgb), np.zeros(alpha.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = np.roll(known, (dy, dx), (0, 1))
            acc += np.roll(rgb, (dy, dx), (0, 1)) * k[..., None]
            cnt += k
        fill = ~known & (cnt > 0)
        rgb[fill] = acc[fill] / cnt[fill][:, None]
        known = known | fill
    return rgb


def encode(paths):
    os.makedirs(OUT_KTX2, exist_ok=True)
    files = {}
    for name, png in paths.items():
        out = os.path.join(OUT_KTX2, f"decals_{name}_1k.ktx2")
        srgb = name == "basecolor"
        cmd = ["toktx", "--t2", "--encode", "uastc", "--uastc_quality", "3", "--zcmp", "19", "--genmipmap",
               "--lower_left_maps_to_s0t0", "--assign_oetf", "srgb" if srgb else "linear",
               "--assign_primaries", "bt709" if srgb else "none", "--uastc_rdo_l", "0.5" if name == "normal" else "1.0"]
        if not srgb:
            cmd += ["--target_type", "RGB"]
        subprocess.run(cmd + [out, png], check=True)
        files[os.path.basename(out)] = {"bytes": os.path.getsize(out), "sha256": sha256(out)}
    return files


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    os.makedirs(OUT_PNG, exist_ok=True)
    sc, cam = setup_scene()
    cols = {}
    for name, builder in (("manhole", manhole), ("grate", grate), ("joint", joint), ("patch", patch)):
        cols[name] = bpy.data.collections.new(name)
        sc.collection.children.link(cols[name])
        builder(cols[name], PIECES[name][3])
    color = render_cells(sc, cam, cols, "color", OUT_PNG)
    normal = render_cells(sc, cam, cols, "normal", OUT_PNG)
    base = np.zeros((ATLAS, ATLAS, 4), np.float32)
    nrm = np.zeros((ATLAS, ATLAS, 4), np.float32)
    nrm[..., :3] = (128 / 255, 128 / 255, 1.0)
    nrm[..., 3] = 1.0
    cells = {}
    for name, (cx, cy, side, _) in PIECES.items():
        x0, y0 = cx * CELL, cy * CELL
        c, n = color[name], normal[name]
        a = c[..., 3]
        rgb = dilate(c[..., :3], a)
        base[y0:y0 + CELL, x0:x0 + CELL, :3] = rgb
        base[y0:y0 + CELL, x0:x0 + CELL, 3] = np.where(a > 0.5, 1.0, a)   # hard coverage; AA texels keep their fraction
        flat = np.array([128 / 255, 128 / 255, 1.0], np.float32)
        nrm[y0:y0 + CELL, x0:x0 + CELL, :3] = np.where((a > 0.02)[..., None], n[..., :3], flat)
        ys, xs = np.where(a > 0.5)
        bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        assert min(bx0, by0, CELL - bx1, CELL - by1) >= MARGIN, f"{name}: content closer than {MARGIN} px to its cell edge"
        pxm = CONTENT / side
        cells[name] = {"uv": [round((x0 + bx0) / ATLAS, 6), round((y0 + by0) / ATLAS, 6),
                              round((x0 + bx1) / ATLAS, 6), round((y0 + by1) / ATLAS, 6)],
                       "metres": [round((bx1 - bx0) / pxm, 3), round((by1 - by0) / pxm, 3)]}
    paths = {"basecolor": os.path.join(OUT_PNG, "decals_basecolor_1k.png"), "normal": os.path.join(OUT_PNG, "decals_normal_1k.png")}
    save_png(base, paths["basecolor"])
    save_png(nrm, paths["normal"])
    for m in MATS:   # leave the master in the colour-pass state (albedo x AO emission), a readable look
        build(m, "color")
    bpy.ops.wm.save_as_mainfile(filepath=MASTER, compress=True)
    atlas = {"resolution": ATLAS, "cells": cells}
    if "--no-encode" in ARGV:
        print("SUMMARY", json.dumps(atlas))
        return
    atlas["files"] = encode(paths)
    atlas["scriptSha256"], atlas["masterSha256"] = sha256(os.path.join(HERE, "bake.py")), sha256(MASTER)
    with open(os.path.join(HERE, "atlas.json"), "w") as f:
        json.dump(atlas, f, indent=2)
        f.write("\n")
    print("SUMMARY", json.dumps(atlas, indent=1))


main()
