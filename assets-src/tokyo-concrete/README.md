# Tokyo concrete (tunnel lining and rail deck material, asset half)

Formwork concrete for the Tokyo Afterdark tunnel lining and rail deck: one seamless 4 m x 4 m tile holding 2 x 2 panels
of 2 m with recessed joints, 4 tie holes per panel and faint water streaks, baked in Blender from a CC0 scan and encoded
to KTX2. Same maps, packing, colour spaces and KTX2 settings as `assets-src/neon-pavement/`; packed.b is a damp-streak
mask instead of a puddle mask. Mid-grey albedo (mean linear 0.198): the runtime tints it dark navy.

| File | What |
| --- | --- |
| `bake.py` | Cleans the scan, models joints, tie holes and streaks, bakes base colour / normal / packed at 1K and 2K, encodes KTX2, saves the master, prints a `SUMMARY` (hashes, bytes, measured albedo, roughness, streak coverage) |
| `tokyo-concrete.blend` | Editable master (tile plane `concrete_tile_4m` + node material with a Bump node on the joint / tie-hole height field; input images are rebuilt by `bake.py`, not packed) |

## Rebuild

From the repo root, after `python3 -I scripts/assets/fetch_polyhaven.py fetch` (the scan is in its `SOURCES`):

```sh
"$BLENDER_BIN" --background --factory-startup --python assets-src/tokyo-concrete/bake.py -- <png-dir>
```

`bake.py` refuses a cached input whose sha256 differs from the cache's `sources.json`; `-- <png-dir> --no-encode`
writes PNGs and the master only. Needs `toktx` on `PATH`. After a rebuild copy the `SUMMARY` hashes and bytes into the
`tokyo-concrete` entry of `src/material-manifest.ts` with the new sha256 of `bake.py` and `tokyo-concrete.blend`;
`tests/tokyo-concrete-material.test.js` fails until they match. `neon-pavement/bake.py` runs its bake on import, so its
helpers are rewritten here rather than imported.

## Source and licence

| Field | Value |
| --- | --- |
| Title | Concrete Wall 008 |
| Author | Charlotte Baglioni (photography), Dario Barresi (processing) |
| URL | https://polyhaven.com/a/concrete_wall_008 |
| Licence | CC0-1.0 (Poly Haven) |
| Scan size | 2.71 m x 2.71 m (Poly Haven dimensions), seamless |
| Files (4K) | sha256 |
| `concrete_wall_008_diff_4k.jpg` | `9452c58ce2256afe9e96f04952712a1c22c012b61dc048ad10a18e62f6c26c63` |
| `concrete_wall_008_nor_gl_4k.png` | `8e11ba4e68cdaf4817f5ae2ba25de9bc47276be74c016588b9809c8088faafff` |
| `concrete_wall_008_rough_4k.jpg` | `a680afcc21e0cb3009cce032f17a3e851cb3b0c03601b2b8ab7924887d7ad376` |
| `concrete_wall_008_ao_4k.jpg` | `55b87c360507342f4422d3d32e6de54cacb659fa5b47b850e5a01cde4c0dc9d5` |

Download bytes (4K): diffuse 11,173,378, normal 56,404,137, roughness 5,833,954, AO 9,115,465. The files stay in
`$HOME/.cache/skyline-rush/polyhaven/concrete_wall_008/` (never committed).

The scan has its own formwork joints and tie holes (0.68 m x 1.35 m panels) that clash with the 2 m grid, so `bake.py`
fills those bands and dark round spots from shifted clean concrete of the same scan (299 spots plus the joint bands) and
keeps its pores and mottling; the scan then repeats twice per tile (2 m of scan per repeat).

## Integration contract

| Map | Path (under `public/`) | Colour space | three.js |
| --- | --- | --- | --- |
| base colour | `materials/tokyo-concrete/concrete_basecolor_{1k,2k}.ktx2` | sRGB | `map`, `SRGBColorSpace` |
| normal | `materials/tokyo-concrete/concrete_normal_{1k,2k}.ktx2` | linear | `normalMap`, OpenGL tangent (+Y = +v), `NoColorSpace` |
| packed | `materials/tokyo-concrete/concrete_packed_{1k,2k}.ktx2` | linear | R `aoMap`, G `roughnessMap`, B damp-streak mask, `NoColorSpace` |

UASTC + zstd, 1024² / 2048², full mip chain, rows v = 0 first (`flipY = false`), `RepeatWrapping`. One UV repeat = 4 m
(`tileMetres`): u, v = world metres / 4. Joints lie on u, v = 0 and 0.5 (a joint straddles each tile edge, so it tiles);
tie holes sit 0.45 m and 1.55 m inside each panel on both axes; streaks run along -v (down, v up), a drip under each hole.
Joint depth 6 mm (16 mm wide), tie hole 40 mm across, 10 mm deep, as Bump-node normals plus a cavity term in packed.R.
Measured on the baked 1K: mean linear albedo 0.198, roughness p5 / mean / p95 = 0.796 / 0.846 / 0.886, streak
coverage (packed.b > 0.5) 2.7 %, mean AO 0.966. Bytes: 1K set 1,240,712 B; 2K set 4,553,162 B (budgets as `neon-asphalt`).
