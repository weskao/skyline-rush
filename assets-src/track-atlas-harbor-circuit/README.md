# Harbor Circuit editable runtime layout

`harbor-runtime-layout.blend` is an editable Blender 5.2.5 LTS snapshot derived from the Harbor Circuit runtime. It includes the loop, lane strips, shared rail data, ground, lighthouse, outer water, rocky shoreline arcs (0.900–1.190 km and 1.380–1.670 km), static service berths (1.0838 and 1.5167 km), and a workboat outside the second berth. The Blender file is not loaded by the game. The authoring material follows the Medium/High land tone; Low retains the original runtime color, while the sea and rock materials are common to all tiers.

Runtime sources: [circuit-scene.ts](../../src/circuit-scene.ts), [harbor-rocky-waterfront.ts](../../src/harbor-rocky-waterfront.ts), [harbor-service-berths.ts](../../src/harbor-service-berths.ts), [harbor-workboat.ts](../../src/harbor-workboat.ts), and [circuit-track.ts](../../src/circuit-track.ts). The model uses meters and the right-handed conversion `(x, y, z) → (x, -z, y)` from Three.js. The 37 named berth parts retain independent pivots and colors; at runtime they share one static 444-triangle mesh, hidden on Low and culled by the camera.

The workboat is one 254-triangle vertex-colored runtime mesh with no textures or collision. It follows a continuously closed seaward route (about 1.95 m/s); Low hides it and reduced motion freezes it. The editable Blender boat sits at one sampled route pose, with a named independent 1,024-point cyclic guide for the route. The guide is not render geometry, and no animation constraint, wake, or audio is included.

An independent Blender reopen verified the 49 previous objects are unchanged, the new boat's windings and colors match its runtime export, and its sampled world positions differ by less than 0.031 mm. The guide reproduces the sampled route points. Game lighting and original-image fidelity are separate checks.

- Blender SHA-256: `3cb26c8931a470463c6c347a7db8ded35a9262e9f7416e934e83ee8232c53d97`
- Workboat mesh and route export SHA-256: `e6ba63728f9890608a8e35d714dfba6f4df7e863618a0bb838c96daeada13f4d`

## Lighthouse lantern preview

The existing lighthouse cylinder and orange crown are unchanged; the native
column material has an editable static High-quality glazing/sill node graph.
It matches the game effect's local band, azimuth and linear palette, but Blender
lighting and tone mapping are not a pixel match. Use **Material Preview** or
**Rendered** view to see it. Only the live runtime
[lantern shader](../../src/harbor-beacon-lantern.ts) controls quality; Low still
uses the original plain shaft. There is no animated beam, transparency, extra
light, model, texture or collider. The native material's original diffuse
metadata is unchanged.

To rebuild the static preview from the unpatched parent snapshot, run from the
repo root. This writes a separate preview and does not overwrite the canonical
model:

```sh
work=$(mktemp -d)
git show e216afa4aaf7c2c8ff5fb5226833f1ae5f348a9b:assets-src/track-atlas-harbor-circuit/harbor-runtime-layout.blend > "$work/harbor-stock.blend"
blender -b -t 1 --disable-autoexec --python-exit-code 71 "$work/harbor-stock.blend" \
  -P assets-src/track-atlas-harbor-circuit/preview-beacon-lantern.py -- "$work/harbor-preview.blend"
```

## Verify against the current race code

From the repository root, with the project dependencies installed, run the exporter using Node.js 24 and the checked-in snapshot using Blender 5.2.5 LTS. No game files or Blender data will be modified.

```sh
snapshot=$(mktemp)
node --experimental-strip-types assets-src/track-atlas-harbor-circuit/export-runtime-verification.mjs "$snapshot"
blender -b -t 1 --disable-autoexec --python-exit-code 71 \
  assets-src/track-atlas-harbor-circuit/harbor-runtime-layout.blend \
  -P assets-src/track-atlas-harbor-circuit/verify-native-layout.py -- "$snapshot"
rm -f "$snapshot"
```

The verifier checks every mesh, including all 37 movable berth parts, against the runtime at the grid and boat clock sample. It compares world-space vertices, every triangle's winding, UVs where present, the linear vertex and base colors, the common rail mesh, and the complete cyclic workboat path. Verified at 48 meshes and 23,602 triangles: maximum world-position deviation 0.066 mm; the 1,024-point route deviated by at most 0.022 mm.

This certifies the current editable models against the current race renderer's geometry. It excludes original-art fidelity, unimplemented surf, animated lighting and atmospheric effects, and device performance. See the [Harbor visual checklist](../../docs/designs/3d-pipeline/track-profiles/harbor/TODO.md) for those separate items.

The renderer batches both static guardrails in one instanced draw. The export validates both instance scales at the renderer's Float32 precision, then expands them into the original two editable rail objects at canonical dimensions. The pre-batch and batched exporter snapshots are byte-identical; no source model rebake is needed.

The editable `Rocky Waterfront` mesh uses the detailed-tier wet-rock toe palette from the current exporter. Only the 960 POINT RGB entries at the foot of each shore arc (1,920 total) differ from the original stock color. The first arc is unchanged from the previous detailed snapshot; this revision updates the second arc. Alpha, topology, UVs, all other meshes and the workboat path are unchanged. Low keeps the original runtime palette. Medium and High reuse the one cached color attribute and refresh it only on a tier transition, not each frame. The complete Blender verifier passes against the current detailed snapshot.

## Second berth roof

The outer Berth B shed keeps its original eave and roof footprint. Only the roof and ridge meshes (parts 33 and 34) form a low, shallow crest in the detailed-tier renderer; their native position, normal and color layers are synchronized. The other berth pieces, water, rails, track, camera and boat are unchanged. In a separate Blender 5.2.5 process, the complete native verifier checked 48 meshes and 23,602 triangle windings (maximum world-position difference 0.0652 mm; boat path 0.0214 mm).

Layout SHA-256 before the maintenance gallery: `510e233918366e97a64356db6f312f4eecf3c60bdeae003a0f93a1c278d05e57`.

## Lighthouse maintenance gallery

The editable graphite maintenance gallery is an independent mesh next to the original lantern crown. Its 12-sided platform, upper rail and posts occupy the reference location below the lantern without changing the column, roof silhouette, lamps, terrain, road or collision. Medium/High merge its 336 new triangles into the existing crown submission; they share the same material and add no draw. Low still uses the stock crown. The detailed geometry is created lazily, retained across quality changes, and is not rebuilt each frame.

The current Blender file reopens with 49 meshes and 23,938 verified triangle windings. The full-layout maximum world-position difference remains 0.0652 mm, and the closed workboat path remains within 0.0214 mm of the runtime export. These are authoring parity checks, not visual or device-performance acceptance.

To rebuild the additive native change from the parent layout, generate the JSON as described above, copy the parent `harbor-runtime-layout.blend` to a separate stock path, then run:

```sh
blender -b -t 1 --disable-autoexec --python-exit-code 71 "$stock" \
  -P assets-src/track-atlas-harbor-circuit/add-beacon-gallery.py -- "$snapshot" "$output"
```

Layout SHA-256 before the verge planting: `0e17f6c939a525f9c268852d58a8d6a04f5d68774f6c0402389564f382f3033f`.

## Verge planting

Medium and High continue the `Rocky Waterfront` mesh past the two shores: low coastal scrub and pale boulders on both
verges, at least 12.5 m from the centreline, behind the guard rails. The harbour side stays open from 0.82 to 1.70 km so
the surf and the berths keep their view. The planting shares the shore rocks' mesh, material and draw; it has no
texture, transparency or collider. Low submits the 960 shore triangles alone, exactly as before.

The file was rebuilt with Blender 5.3.1 and reopened: 49 meshes and 33,586 verified triangle windings, maximum
world-position difference 0.0652 mm, closed workboat path within 0.0215 mm. To rebuild only this mesh, write the JSON
snapshot as described above, then run:

```sh
blender -b -t 1 --disable-autoexec --python-exit-code 71 \
  assets-src/track-atlas-harbor-circuit/harbor-runtime-layout.blend \
  -P assets-src/track-atlas-harbor-circuit/rebuild-rocky-waterfront.py -- "$snapshot" "$output"
```

Current layout SHA-256: `943bfe7e66c1576a7a3524955f2f70edde5430e9b4940a6085c7d13f5197c7c8`.
