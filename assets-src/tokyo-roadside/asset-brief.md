# AR_TokyoRoadside

- ASSET — AR_TokyoRoadside, the 53 low-rise blocks that line Tokyo Afterdark from the start to 3,120 m.
- CATEGORY — Architecture, parametric street-block kit (one builder, `roadside_block`, in `roadside.py`).
- SOURCE — The procedural facades (`src/tokyo-roadside-facade.ts`, `src/tokyo-roadside.ts`) fix the plots, the three
  silhouettes and the floor counts. The owner's reference images in `docs/designs/3d-pipeline/track-profiles/tokyo/`
  (`neighborhood-street-life.webp`, `neighborhood-aerial.webp`) guide the relief.
- SCALE — metres, ground-centred, Blender Z up, street face −Y (GLB +Z). Nominal block 18 × 12 m, sunk 0.2 m into the
  pavement. Each instance is scaled to its plot (`length/18`, `depth/12`), so every block stays inside the clearance
  box the game measures (`roadsideBox`); `build.py` asserts the bounds per node.
- VARIANTS — `roadside_shop2`, `roadside_apt3`, `roadside_apt4`, `roadside_office2`, `roadside_office3` (facade and floor
  counts the plan can produce), each with a `_medium` sibling. Per-instance wall tint (instance colour) varies
  the tone, as the procedural blocks did.
- PARTS — recessed window bays with frames and mullions, balconies with railings and dividers, canopies and noren,
  lit signs standing at least 0.15 m proud, floor bands, parapets, stair houses, condensers, tank and downpipes
  (three-sided channels, no face against the wall). No face is layered over another
  (3d-asset-pipeline item 35, `tests/tokyo-roadside-kit.test.js`).
- MATERIALS — the shop kit's two: "Street structure" (lit, vertex colour) and "Shop glow" (runtime
  `MeshBasicMaterial` with vertex colours, lit colours below .9). Zero textures, no new shader program.
- TARGET — High/Ultra 522–1,082 triangles per node, Medium 134–248. GLB 4,698 triangles, 74,988 bytes, check-glb PASS.
  Medium, High and Ultra draw the kit; Low, Endless and a missing or failed GLB keep the procedural facades.

Rebuild from the repository root:

```
"$BLENDER_BIN" -b --factory-startup --python-exit-code 1 --python assets-src/tokyo-roadside/build.py
node scripts/assets/export-glb.mjs tokyo-roadside
node scripts/assets/optimize-glb.mjs tokyo-roadside
node scripts/assets/check-glb.mjs tokyo-roadside --promote
```

then re-pin `masterSha256`, `scriptSha256` (of `build.py`) and `glb` in `src/tokyo-roadside-manifest.ts`. Review renders:
`"$BLENDER_BIN" -b assets-src/tokyo-roadside/tokyo-roadside.blend -P assets-src/tokyo-roadside/render.py` writes
`review/lineup_high.png`, `review/lineup_high_left.png` and `review/lineup_medium.png`.
