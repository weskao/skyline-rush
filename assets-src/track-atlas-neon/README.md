# Neon Downtown editable route layout

**霓虹都會｜可編輯路線快照。** 此檔以目前遊戲中的道路、飛行軌跡與地標位置為準，不改遊戲畫面或玩法。檔內網格可編輯，但與原始 Blender 母檔未做即時連結；需要完整材質預覽時，可依下方指令重建。

This is a Blender layout of the finite Neon Downtown race, derived from published runtime source at `5f5849c1efa7d173e2f968f70b9d1f8e39d6b991`. It is an editable reference scene, not a new runtime level, and does not change collision, topology, rewards, shaders, visibility or performance.

- **01 Exact mainline and runout:** 850 runtime road rows including the existing continuation through +180 m, grouped along the eight authored sectors without splitting or duplicating cells. The timing gantry stays at 10,000 m, separate from the sampled row grid. The city strips and outer quays reuse the actual 3,224 ground triangles.
- **02 Flight paths:** two actual solo-race stepped traces at 2,200–2,700 m and 8,290–8,750 m, with takeoff/landing and original renderer guide boxes. The boxes are wireframe in the native view and are not drivable geometry or collision edits. The measured in-corridor distances are 499.248 m and 460.226 m; use the living race for flight behavior.
- **03 Runtime anchors:** sector starts, 10,000 m finish and +30/+95/+180 m positions pinned to the actual High finished replay, with road under the finish car at each offset. Finite play stops after one race; the visible runout reuses the existing opening asphalt, not a third route or a new lap.
- **04 Shipping GLB comparison:** 4,772 editable placements share 35 runtime LOD0 meshes across all eight sectors. All 83 High streaming windows were compared against the live production instancing function (38,176 matrices, both bands). This static full-detail authoring view is not a frame of the streamed game.
- The independent editable masters remain `assets-src/neon-city/neon-city.blend` (20 model roots) and `assets-src/neon-landmarks/neon-landmarks.blend` (15 model roots). Existing packed runtime GLBs are their distinct shipping exports. The compact route scene uses decoded copies of the shipping mesh primitives and simple editable material slots. The optional packed-preview layout additionally contains all 11 decoded shipping maps. Neither needs an external file to reopen. Its editable objects record the matching original asset and master as portable Blender-relative metadata (for example, `//../neon-city/neon-city.blend`). These paths are provenance pointers, not live Blender links: the native libraries have an external atlas contract, and name parity alone does not prove material/vertex parity or that master edits already propagate to game. No master or separate texture blobs have been duplicated or replaced.

The route is intentionally **not** an offline reconstruction of runtime rain, reflections, bloom, tide, animated blossoms, traffic, UI, rendered finish gantry, LOD churn, or physics. The pavement is a plain authoring material; use actual game A/B and device measurements for fidelity/performance. This checkpoint proves that the editable route layout follows the game's source and that its dependencies have provenance, not that every scene matches the original art or runs smoothly on hardware.

## Rebuild and verify

Run at the repo root on Node 24+ with dependencies installed and Blender 5.2.5. Keep the checked-in masters and runtime GLBs available at their normal paths (or set `NEON_ASSET_PUBLIC` and pass a directory containing the two exact master files as the final argument).

```bash
work="$(mktemp -d)"
tools=assets-src/track-atlas-neon/tools
node --experimental-strip-types "$tools/export-layout.mjs" "$work/layout.json"
node "$tools/prepare-native-glb.mjs" "$work/layout.json" "$work/imports" --compact
blender -b -t 1 --python-exit-code 1 --python "$tools/build-route-native.py" -- \
  "$work/layout.json" "$work/neon-downtown-route-layout.blend"
```

The exporter refuses mismatched published source and assets. The import adapter uses the project's Basis transcoder and Meshopt decoder to convert the pinned KTX2/meshopt payload to Blender-readable PNG/mesh buffers without changing the originals. The Blender builder checks same-name independent master LOD0 objects and converted geometry (excluding the 48 degenerate and 4 duplicate index faces Blender would normally discard), saves, reopens, then rechecks all 4,772 transforms, mesh sharing and texture packing.

Both files use Blender compression and reopen independently when relocated. To build the **optional packed offline preview** instead of the compact repo candidate, omit `--compact` from the decoder and save to a different filename. This embeds 11 shipping map previews only in that optional .blend; no duplicate maps, master files or GLB scratch derivatives are included in the compact repo candidate.
