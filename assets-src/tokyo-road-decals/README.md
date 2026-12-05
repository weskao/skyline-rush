# Tokyo road-furniture decals (asset half)

Four pieces of Tokyo road furniture modelled as real geometry in Blender (procedural `bpy`, no downloads, so the
licence is the project's own work) and baked orthographically, viewed straight down, into one 1024 x 1024 atlas of
2 x 2 cells of 512 px. The game draws them as instanced alpha-tested quads lying on the wet asphalt.

| File | What |
| --- | --- |
| `bake.py` | Builds the pieces, renders albedo x ambient occlusion and the geometry normal per cell (Cycles, emission shaders), assembles the atlas, encodes KTX2, saves the master, writes `atlas.json` |
| `tokyo-road-decals.blend` | Editable master (the four pieces, 10 m apart; per-cell camera framing is in `bake.py`) |
| `atlas.json` | Cell rectangles, metres, file bytes and sha256, `scriptSha256`, `masterSha256` (the hash table lives here) |

Outputs under `public/materials/tokyo-road-decals/`: `decals_basecolor_1k.ktx2` (sRGB RGBA, alpha = coverage, use
`alphaTest` 0.5) and `decals_normal_1k.ktx2` (linear RGB, OpenGL tangent space, +Y = +v, flat 128,128,255 outside the
pieces). UASTC + zstd, full mip chain, rows v = 0 first (`flipY = false`), as `assets-src/neon-pavement/`.

## Cells

`uv = [u0, v0, u1, v1]` is the piece's tight content rectangle (alpha > 0.5), v = 0 at the first texture row. `metres =
[u extent, v extent]`, so one quad of that size maps the rectangle 1:1. Pixels per metre differ per cell (the 3.5 m joint
fills its cell width at about 136 px/m, the 1 m pieces at 476 px/m). Every piece is inset at least 16 px from its cell.

| Cell | Quadrant (image) | Piece |
| --- | --- | --- |
| `manhole` | top left | cast-iron cover, 0.9 m frame in a thin concrete collar, radial ribs, studs, two pick holes |
| `grate` | top right | 1.0 m x 0.5 m steel drain grate, long bars with dark gaps, frame |
| `joint` | bottom left | bridge expansion joint, 3.5 m x 0.35 m, finger plates, edge angles, bolts (long axis along u) |
| `patch` | bottom right | about 2.4 m x 1.6 m darker, smoother asphalt repair with a tar-sealed edge band and sealed cracks |

Albedo (linear): cast iron about 0.11, steel 0.2-0.3, collar concrete 0.17, patch 0.028, tar 0.012.

## Rebuild

From the repo root; needs Blender and `toktx` (KTX-Software) on `PATH`:

```sh
"$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-road-decals/bake.py -- <png-dir>
```

`-- <png-dir> --no-encode` writes PNGs and the master only. Deterministic (fixed seed) apart from Blender's own `.blend`
bytes, so rerun fully and commit `atlas.json` with the files; `tests/tokyo-road-decals.test.js` fails until hashes match.
