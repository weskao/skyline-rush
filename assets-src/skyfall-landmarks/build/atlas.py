"""The one atlas of the Skyfall Archipelago landmark kit: base colour, normal, occlusion-roughness-metal and emissive.

No render bake: the Skyfall look lights the kit at run time, so the maps are composed here with numpy from the
scanned CC0 sets (Poly Haven, sources.json beside build.py, fetched by fetch_sources.py into a cache outside the
repo; every file is checked against its recorded sha256) plus drawn joints and lamps. The scan helpers are the Sky
Spiral kit's (assets-src/spiral-landmarks/build/atlas.py), copied: one kit never imports another's build.

Layout, bottom to top. A band spans the full width, so it repeats along u and a long member never stretches it.
  stone     sky-ring and checkpoint voussoirs, undercroft ribs: the sandstone blocks at 32 px/m, cool grey-green
  relic     terrace relic columns: the same scan at 64 px/m, warm
  steel     bridge girders and braces: painted plate at 64 px/m with panel seams
  concrete  bridge pylons: the concrete scan at 32 px/m with lift joints
  swatch    cells (no repeat): crystal (sky-ring rim), beacon (checkpoint), gold (finish), brass, cable, dark

Albedos are linear and under 0.62. The lamp colours are the procedural scene's own (rim 0xa7ecff at its 0.48
opacity, checkpoint 0x98f0ff, finish 0xffdb91) and stay at or under 1.0 linear: the course's bloom threshold
is 1.65, so a lamp glows by its colour, never by blowing out.
"""
import hashlib
import json
import os
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent.parent
CACHE = Path(os.environ.get("POLYHAVEN_CACHE") or Path.home() / ".cache" / "skyline-rush" / "polyhaven")
SIZE = 2048
PAD = 3   # texels kept clear inside every band and cell edge (mip bleed)
# name: (first row, rows, texels per metre)
BANDS = dict(stone=(0, 640, 32.0), relic=(640, 384, 64.0), steel=(1024, 256, 64.0), concrete=(1280, 384, 32.0))
SWATCH = (1664, 384)
# name: (first column, columns, rows used)
CELLS = dict(crystal=(0, 256, 384), beacon=(256, 256, 384), gold=(512, 256, 384), brass=(768, 256, 384),
             cable=(1024, 256, 384), dark=(1280, 128, 384))
LUMA = np.array((0.2126, 0.7152, 0.0722), np.float32)


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def hex_linear(value):
    return tuple(float(to_linear(np.float32(((value >> s) & 255) / 255))) for s in (16, 8, 0))


STONE, RELIC = hex_linear(0x9aadaf), hex_linear(0xc7af86)
STEEL, CONCRETE = hex_linear(0x687d88), hex_linear(0xa1aca9)
BRASS, CABLE = hex_linear(0xc6b181), hex_linear(0x354a54)
DARK = (0.03, 0.035, 0.04)
CYAN, BEACON, GOLD = hex_linear(0xa7ecff), hex_linear(0x98f0ff), hex_linear(0xffdb91)
LAMPS = dict(crystal=(CYAN, 0.48), beacon=(BEACON, 1.0), gold=(GOLD, 1.0))   # cell: (colour, share stored)


def scan(set_id, key):
    """One 1k map of a recorded set as rows-from-the-bottom floats (file values, undecoded)."""
    record = json.loads((HERE / "sources.json").read_text(encoding="utf-8"))
    entry = next(f for s in record["sets"] if s["id"] == set_id for f in s["files"] if f["map"] == key)
    path = CACHE / entry["path"]
    assert path.exists(), f"{path} is missing: run python3 -I assets-src/skyfall-landmarks/fetch_sources.py"
    assert hashlib.sha256(path.read_bytes()).hexdigest() == entry["sha256"], f"{entry['path']}: sha256 differs from sources.json"
    image = bpy.data.images.load(str(path))
    image.colorspace_settings.name = "Non-Color"
    w, h = image.size
    pixels = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(h, w, 4)[..., :3]


def tile(image, px, rows, cols, shift=(0, 0)):
    """The scan box-filtered to px a side, repeated over rows x cols."""
    f = image.shape[0] // px
    small = image.reshape(px, f, px, f, 3).mean(axis=(1, 3))
    small = np.roll(small, shift, axis=(0, 1))
    return np.tile(small, (-(-rows // px), -(-cols // px), 1))[:rows, :cols]


def blur(a, n=2):
    for _ in range(n):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


def joints(rows, cols, every_u, every_v, width=3):
    """1 on the joint lines: every `every_u` columns, every `every_v` rows and both band edges."""
    y, x = np.mgrid[0:rows, 0:cols]
    du = np.minimum(x % every_u, every_u - x % every_u)
    dv = np.minimum(y % every_v, every_v - y % every_v)
    return ((du < width / 2) | (dv < width / 2) | (y < width / 2) | (y >= rows - width / 2)).astype(np.float32)


def surface(set_id, px, rows, cols, tint, paint, strength, shift=(0, 0)):
    """A scan as a painted surface: the tint lit and darkened by the scan's own light and dark (`paint` of it),
    times its occlusion. Returns (albedo, normal xy, occlusion, roughness)."""
    diffuse = to_linear(tile(scan(set_id, "Diffuse"), px, rows, cols, shift))
    arm = tile(scan(set_id, "arm"), px, rows, cols, shift)
    normal = (tile(scan(set_id, "nor_gl"), px, rows, cols, shift)[..., :2] - 0.5) * 2 * strength
    luma = diffuse @ LUMA
    detail = 1 - paint + paint * luma / luma.mean()
    albedo = np.asarray(tint, np.float32) * (detail * (0.55 + 0.45 * arm[..., 0]))[..., None]
    return np.minimum(albedo, 0.6), normal, arm[..., 0], arm[..., 1]   # a bright grain never passes the 0.62 albedo cap


def groove(normal, mask, depth=1.6):
    """Adds the relief of a recessed `mask` to a normal map's xy."""
    soft = blur(mask)
    normal[..., 0] += (np.roll(soft, -1, 1) - np.roll(soft, 1, 1)) * depth
    normal[..., 1] += (np.roll(soft, -1, 0) - np.roll(soft, 1, 0)) * depth


def compose():
    """The four maps at SIZE, rows from the bottom: (albedo, normal xy, occlusion-roughness-metal, emissive), linear."""
    albedo = np.zeros((SIZE, SIZE, 3), np.float32)
    normal = np.zeros((SIZE, SIZE, 2), np.float32)
    orm = np.zeros((SIZE, SIZE, 3), np.float32)
    orm[..., 0], orm[..., 1] = 1.0, 0.6
    emissive = np.zeros((SIZE, SIZE, 3), np.float32)

    def band(name, set_id, px, tint, paint, strength, rough, seams=None, shift=(0, 0), metal=0.0):
        r0, rows, _ = BANDS[name]
        a, n, occ, scan_rough = surface(set_id, px, rows, SIZE, tint, paint, strength, shift)
        if seams:
            mask = joints(rows, SIZE, *seams)
            a *= (1 - 0.55 * mask - 0.2 * blur(mask, 6))[..., None]
            groove(n, mask)
            occ = occ * (1 - 0.5 * blur(mask, 4))
        albedo[r0:r0 + rows], normal[r0:r0 + rows] = a, n
        orm[r0:r0 + rows, :, 0], orm[r0:r0 + rows, :, 1] = occ, np.clip(rough * 0.5 + scan_rough * 0.5, 0, 1)
        orm[r0:r0 + rows, :, 2] = metal

    # px divides the 1k scan: 128 px a tile is 4 m of sandstone at 32 px/m (the 3 m scan at megastructure size)
    band("stone", "large_sandstone_blocks", 128, STONE, 0.7, 1.0, 0.85)
    band("relic", "large_sandstone_blocks", 256, RELIC, 0.75, 1.0, 0.8, shift=(60, 140))
    band("steel", "blue_metal_plate", 128, STEEL, 0.45, 0.8, 0.45, seams=(256, 128, 3), metal=0.3)
    band("concrete", "concrete_wall_008", 128, CONCRETE, 0.6, 0.9, 0.75, seams=(1024, 96, 3))

    def cell(name):
        c0, cols, rows_used = CELLS[name]
        return slice(SWATCH[0], SWATCH[0] + rows_used), slice(c0, c0 + cols)

    for name, (colour, share) in LAMPS.items():
        # a dark glassy base so the stored emission is what reads; facets catch a soft spec
        albedo[cell(name)] = np.asarray(colour, np.float32) * 0.18
        emissive[cell(name)] = np.asarray(colour, np.float32) * share
        orm[cell(name) + (1,)] = 0.25
    albedo[cell("brass")], orm[cell("brass") + (1,)], orm[cell("brass") + (2,)] = BRASS, 0.4, 0.85
    albedo[cell("cable")], orm[cell("cable") + (1,)], orm[cell("cable") + (2,)] = CABLE, 0.45, 0.7
    albedo[cell("dark")], orm[cell("dark") + (1,)] = DARK, 0.8
    return albedo, normal, orm, emissive


def save(name, rgb, colorspace, file_format):
    """8-bit file under textures/ (values written as given), returned as the image the shipped material samples."""
    size = rgb.shape[0]
    image = bpy.data.images.new(name, size, size, alpha=False)
    image.colorspace_settings.name = colorspace
    pixels = np.ones((size, size, 4), np.float32)
    pixels[..., :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(HERE / "textures" / f"{name}.{'jpg' if file_format == 'JPEG' else 'png'}")
    image.file_format = file_format
    image.save(quality=92)
    return image


def half(a):
    return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, -1).mean(axis=(1, 3))


def build(name):
    """Writes the four textures; returns (images, measurements for contract.json)."""
    albedo, normal_xy, orm, emissive = compose()
    assert albedo.max() < 0.62, f"albedo {albedo.max()} over 0.62"
    xy = half(normal_xy)
    z = np.sqrt(np.clip(1 - (xy ** 2).sum(-1), 0.05, 1))
    unit = np.dstack((xy, z)) / np.linalg.norm(np.dstack((xy, z)), axis=-1, keepdims=True)
    (HERE / "textures").mkdir(exist_ok=True)
    images = dict(base=save(f"{name}_basecolor", to_srgb(albedo), "sRGB", "JPEG"),
                  normal=save(f"{name}_normal", unit * 0.5 + 0.5, "Non-Color", "PNG"),
                  orm=save(f"{name}_orm", half(orm), "Non-Color", "PNG"),
                  emissive=save(f"{name}_emissive", to_srgb(half(emissive)), "sRGB", "PNG"))   # JPEG speckles the black
    assert not emissive[:SWATCH[0]].any(), "a lamp on a stone, steel or concrete band"
    stats = dict(textures={k: dict(file=f"textures/{Path(i.filepath_raw).name}", px=i.size[0]) for k, i in images.items()},
                 lamps={k: dict(linear=[round(c * share, 4) for c in colour], luminance=round(float(np.asarray(colour) @ LUMA) * share, 4))
                        for k, (colour, share) in LAMPS.items()},
                 albedo=dict(stone=list(STONE), relic=list(RELIC), steel=list(STEEL), concrete=list(CONCRETE)),
                 lit_texel_share=round(float((emissive.max(-1) > 0).mean()), 5))
    return images, stats


def band_uv(name):
    """(v0, v1, metres along one u repeat, metres across the band) for a repeating band."""
    r0, rows, density = BANDS[name]
    return (r0 + PAD) / SIZE, (r0 + rows - PAD) / SIZE, SIZE / density, rows / density


def cell_uv(name):
    """(u0, v0, u1, v1) of a swatch cell, inset."""
    c0, cols, rows = CELLS[name]
    return (c0 + PAD) / SIZE, (SWATCH[0] + PAD) / SIZE, (c0 + cols - PAD) / SIZE, (SWATCH[0] + rows - PAD) / SIZE
