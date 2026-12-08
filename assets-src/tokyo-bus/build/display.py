"""LED destination boards (owner D, SPEC.md "Lamps and boards"): the 渋谷駅 dot-matrix texture and the three boards.

The texture is made at build time, deterministically: each glyph of DESTINATION is filled from Blender's bundled Noto
Sans CJK (the font bus_geom.destination() loads), its triangles are supersampled onto a COLS x ROWS dot grid with
numpy, and every dot is drawn round, lit in the palette's amber or faint unlit, on a near-black field. LOD0 gets
512 x 128 (4 texels per dot, a power-of-two fraction); LOD1 gets its 2 x 2 box filter, 256 x 64, which is exactly
LOD0's first mip. Both images are packed into the .blend and drive the Emission Color of bus_display(_low).

board(): Knobs: surface (centre point on the body skin), width and height of the LED face in metres, facing
('-z' front, '+z' rear, '-x' left flank), RECESS (depths along the outward normal).
  Variant nodes: destination_<name> (NEAR, bus_display), destination_<name>_far (FAR, bus_display_low),
  destination_<name>_frame (SHELL, bus_trim); the cover glass is returned for the caller to merge (NEAR, bus_glass).
  Used by: lamps.post (front above the windscreen, rear at the top of the rear face, left flank over the front door).
Every face maps the grid's full width and crops rows evenly, so the dots stay round on any face aspect.
"""
import os

import bpy
import numpy as np

from bus_dims import DESTINATION, MATERIALS
from bus_geom import extrude, part

assert DESTINATION == "渋谷駅", "the boards read 渋谷駅 (never 涉 or 澁)"

COLS, ROWS, PITCH = 128, 32, 4   # dot grid; texels per dot (LOD0 512 x 128, LOD1 256 x 64)
GLYPH, GAP = 22, 8               # glyph height and the gap between glyphs, in dots (reference: gap ~0.4 glyph)
COVER = 0.30                     # share of a dot a stroke must cover to light it (0.4 drops 渋 and 駅 strokes)
DOT_R = 1.25                     # dot radius in texels plus a one-texel soft edge: a dark gap shows between dots
UNLIT, FIELD = 0.03, 0.002       # unlit dot and background, as a share of the lit colour (linear)
EMIT = MATERIALS["bus_display"][3]["emit"]
UP = (0.0, 1.0, 0.0)
FACING = {"-z": ((-1, 0, 0), (0, 0, -1)), "+z": ((1, 0, 0), (0, 0, 1)), "-x": ((0, 0, 1), (-1, 0, 0))}  # right, out
RECESS = {"embed": 0.004, "floor": 0.020, "face": 0.006, "glass": 0.040, "lip": 0.048, "rim": 0.07, "rim_v": 0.025}


def ring(loops):
    """Closed tube through closed loops of equal length, the last joined back to the first: a frame or a bezel."""
    n, k = len(loops[0]), len(loops)
    verts = [tuple(p) for loop in loops for p in loop]
    faces = [(a * n + j, a * n + (j + 1) % n, (a + 1) % k * n + (j + 1) % n, (a + 1) % k * n + j)
             for a in range(k) for j in range(n)]
    return verts, faces


def _glyph_triangles(char):
    """Filled outline of one glyph as (n, 3, 2) triangles in em units, x right and y up. No curve offset: emboldening
    merges the outlines and Blender's fill then floods 駅's counters into one blob."""
    curve = bpy.data.curves.new("glyph", "FONT")
    font = os.path.join(bpy.utils.system_resource("DATAFILES"), "fonts", "Noto Sans CJK Regular.woff2")
    curve.font = bpy.data.fonts.load(font, check_existing=True)
    curve.body, curve.size, curve.resolution_u, curve.fill_mode = char, 1.0, 4, "FRONT"
    ob = bpy.data.objects.new("glyph", curve)
    bpy.context.scene.collection.objects.link(ob)
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(curve)
    mesh.calc_loop_triangles()
    co = np.array([v.co[:2] for v in mesh.vertices])
    tris = co[np.array([t.vertices[:] for t in mesh.loop_triangles])]
    bpy.data.meshes.remove(mesh)
    return tris


def _rasterise(tris, ss=4):
    """Share of each dot covered by the triangles (given in dot units, y up), from ss x ss samples per dot."""
    hit = np.zeros((ROWS * ss, COLS * ss), bool)
    for a, b, c in tris * ss:
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0)
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        x1, y1 = min(x1, COLS * ss), min(y1, ROWS * ss)
        if x0 >= x1 or y0 >= y1:
            continue
        px, py = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        sides = [(q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0]) for p, q in ((a, b), (b, c), (c, a))]
        inside = ((sides[0] >= 0) & (sides[1] >= 0) & (sides[2] >= 0)) | ((sides[0] <= 0) & (sides[1] <= 0) & (sides[2] <= 0))
        hit[y0:y1, x0:x1] |= inside
    return hit.reshape(ROWS, ss, COLS, ss).mean(axis=(1, 3))


def dot_mask():
    """(ROWS, COLS) bool, row 0 at the bottom: which dots are lit. One shared scale, each glyph centred in its cell."""
    glyphs = [_glyph_triangles(ch) for ch in DESTINATION]
    y_lo = min(g[..., 1].min() for g in glyphs)
    scale = GLYPH / (max(g[..., 1].max() for g in glyphs) - y_lo)
    left, placed = (COLS - (len(glyphs) * GLYPH + (len(glyphs) - 1) * GAP)) / 2, []
    for i, g in enumerate(glyphs):
        mid = (g[..., 0].min() + g[..., 0].max()) / 2
        x = left + i * (GLYPH + GAP) + GLYPH / 2 + (g[..., 0] - mid) * scale
        y = (ROWS - GLYPH) / 2 + (g[..., 1] - y_lo) * scale
        placed.append(np.stack([x, y], axis=-1))
    return _rasterise(np.concatenate(placed)) >= COVER


def _srgb(linear):
    return np.where(linear <= 0.0031308, 12.92 * linear, 1.055 * np.power(np.maximum(linear, 0), 1 / 2.4) - 0.055)


def _image(name, linear):
    """Pack an (h, w, 3) linear array as an sRGB byte image, row 0 at the bottom (Blender and glTF agree on that)."""
    h, w = linear.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.concatenate([_srgb(linear), np.ones((h, w, 1))], axis=2).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


def textures():
    """(LOD0, LOD1) images of the board: round dots on a PITCH grid, LOD1 the 2 x 2 box filter of LOD0."""
    lit = dot_mask()
    yy, xx = np.mgrid[0:ROWS * PITCH, 0:COLS * PITCH] + 0.5
    dot = np.clip(DOT_R + 0.5 - np.hypot(xx % PITCH - PITCH / 2, yy % PITCH - PITCH / 2), 0, 1)
    level = np.where(np.kron(lit, np.ones((PITCH, PITCH))) > 0, 1.0, UNLIT)
    linear = (FIELD + (level - FIELD) * dot)[..., None] * np.array(EMIT)
    low = linear.reshape(ROWS * PITCH // 2, 2, COLS * PITCH // 2, 2, 3).mean(axis=(1, 3))
    return _image("bus_display_dots", linear), _image("bus_display_dots_low", low)


def wire(mat, image):
    """The palette gives a flat emit; the board's dots come from the image on Emission Color (strength kept)."""
    nodes = mat.node_tree.nodes
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    tex = nodes.new("ShaderNodeTexImage")
    tex.image, tex.interpolation = image, "Linear"
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])


def board(name, cols, mats, surface, width, height, facing):
    """One recessed, glazed LED board on a body face. Returns the cover glass (verts, faces) for the caller."""
    right, out = FACING[facing]
    r = RECESS

    def pt(a, b, c):
        return tuple(s + a * rv + b * uv + c * ov for s, rv, uv, ov in zip(surface, right, UP, out))

    def rect(hw, hh, c):
        return [pt(-hw, -hh, c), pt(hw, -hh, c), pt(hw, hh, c), pt(-hw, hh, c)]

    w2, h2 = width / 2, height / 2
    thick = tuple(r["face"] * o for o in out)
    verts, faces = extrude(rect(w2, h2, r["floor"]), thick)
    rows = COLS * height / width
    assert GLYPH + 2 <= rows <= ROWS, name + ": the face crops the text or runs past the grid"
    for coll, mat, suffix in (("NEAR", "bus_display", ""), ("FAR", "bus_display_low", "_far")):
        ob = part(name + suffix, cols[coll], verts, faces, mats[mat])
        uv = ob.data.uv_layers.new(name="UVMap")
        for loop in ob.data.loops:
            d = [p - s for p, s in zip(verts[loop.vertex_index], surface)]
            u = sum(a * b for a, b in zip(d, right)) / width + 0.5
            uv.data[loop.index].uv = (u, 0.5 + d[1] / height * rows / ROWS)
        ob["keep_uv"] = True
    inner = (w2 + 0.008, h2 + 0.008)
    outer = (w2 + r["rim"], h2 + r["rim_v"])
    part(name + "_frame", cols["SHELL"], *ring([rect(*outer, -r["embed"]), rect(*outer, r["lip"]),
                                                 rect(*inner, r["lip"]), rect(*inner, r["floor"] - 0.002)]), mats["bus_trim"])
    return extrude(rect(*inner, r["glass"]), tuple(0.003 * o for o in out))
