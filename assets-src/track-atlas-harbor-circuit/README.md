# Harbor Circuit editable runtime layout

`harbor-runtime-layout.blend` is an editable Blender 5.2.5 LTS snapshot derived from the Harbor Circuit runtime. It includes the loop, lane strips, shared rail data, ground, lighthouse, outer water, rocky shoreline arcs (0.900–1.190 km and 1.380–1.670 km), static service berths (1.0838 and 1.5167 km), and a workboat outside the second berth. The Blender file is not loaded by the game.

Runtime sources: [circuit-scene.ts](../../src/circuit-scene.ts), [harbor-rocky-waterfront.ts](../../src/harbor-rocky-waterfront.ts), [harbor-service-berths.ts](../../src/harbor-service-berths.ts), [harbor-workboat.ts](../../src/harbor-workboat.ts), and [circuit-track.ts](../../src/circuit-track.ts). The model uses meters and the right-handed conversion `(x, y, z) → (x, -z, y)` from Three.js. The 37 named berth parts retain independent pivots and colors; at runtime they share one static 444-triangle mesh, hidden on Low and culled by the camera.

The workboat is one 254-triangle vertex-colored runtime mesh with no textures or collision. It follows a continuously closed seaward route (about 1.95 m/s); Low hides it and reduced motion freezes it. The editable Blender boat sits at one sampled route pose, with a named independent 1,024-point cyclic guide for the route. The guide is not render geometry, and no animation constraint, wake, or audio is included.

An independent Blender reopen verified the 49 previous objects are unchanged, the new boat's windings and colors match its runtime export, and its sampled world positions differ by less than 0.031 mm. The guide reproduces the sampled route points. Game lighting and original-image fidelity are separate checks.

- Blender SHA-256: `4e6d13ca1e9d8820fe182d38319769c20962cae17504fdc58c842a56c81ccd19`
- Workboat mesh and route export SHA-256: `e6ba63728f9890608a8e35d714dfba6f4df7e863618a0bb838c96daeada13f4d`
