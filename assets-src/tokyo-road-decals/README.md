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

## Traffic paint

`markings.svg` is the editable, original stencil atlas for white paint, amber speed and curb marks, and blue bicycle
guidance. Cells are 128 × 128 px in a 512 × 640 px grid with a 10 px inset. The right-turn arrow mirrors the left-turn
cell. Shapes were drawn using the road marking order and the police bicycle guidance. [e-Gov road marking order](https://laws.e-gov.go.jp/law/335M50004002003/)
[National Police Agency bicycle guidance](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html)

Lossless `markings.webp` keeps the alpha mask sharp at 512 × 640 px. To regenerate it on macOS with `svg2pdf`, `sips`
and `cwebp` installed, use an empty scratch directory named `work` at the repo root. The point dimensions keep the
PDF rasterization at the atlas pixel dimensions.

```sh
sed 's/width="512" height="640"/width="512pt" height="640pt"/' assets-src/tokyo-road-decals/markings.svg > work/markings.svg
svg2pdf -o work/markings.pdf work/markings.svg
sips -s format png work/markings.pdf --out work/markings.png
cwebp -lossless work/markings.png -o public/materials/tokyo-road-decals/markings.webp
```
