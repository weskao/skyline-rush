# Harbor Circuit editable runtime layout

`harbor-runtime-layout.blend` is an editable Blender 5.2.5 LTS snapshot derived from the Harbor Circuit runtime. It includes the loop, lane strips, shared rail data, ground, lighthouse, outer water, rocky shoreline arcs (0.900–1.190 km and 1.380–1.670 km), static service berths (1.0838 and 1.5167 km), and a workboat outside the second berth. The Blender file is not loaded by the game. The authoring material follows the Medium/High land tone; Low retains the original runtime color, while the sea and rock materials are common to all tiers.

Runtime sources: [circuit-scene.ts](../../src/circuit-scene.ts), [harbor-rocky-waterfront.ts](../../src/harbor-rocky-waterfront.ts), [harbor-service-berths.ts](../../src/harbor-service-berths.ts), [harbor-workboat.ts](../../src/harbor-workboat.ts), and [circuit-track.ts](../../src/circuit-track.ts). The model uses meters and the right-handed conversion `(x, y, z) → (x, -z, y)` from Three.js. The 37 named berth parts retain independent pivots and colors; at runtime they share one static 444-triangle mesh, hidden on Low and culled by the camera.

The workboat is one 254-triangle vertex-colored runtime mesh with no textures or collision. It follows a continuously closed seaward route (about 1.95 m/s); Low hides it and reduced motion freezes it. The editable Blender boat sits at one sampled route pose, with a named independent 1,024-point cyclic guide for the route. The guide is not render geometry, and no animation constraint, wake, or audio is included.

An independent Blender reopen verified the 49 previous objects are unchanged, the new boat's windings and colors match its runtime export, and its sampled world positions differ by less than 0.031 mm. The guide reproduces the sampled route points. Game lighting and original-image fidelity are separate checks.

- Blender SHA-256: `6767cd62ffbabc8a0ce76842f96a0bc3a4b27684ee3123d1a142785ff1eedffc`
- Workboat mesh and route export SHA-256: `e6ba63728f9890608a8e35d714dfba6f4df7e863618a0bb838c96daeada13f4d`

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
