# Harbor Circuit editable runtime layout

`harbor-runtime-layout.blend` is an editable Blender 5.2.5 LTS snapshot derived from the Harbor Circuit runtime geometry. It includes the loop, lane strips, shared rail data, ground, lighthouse, outer water, rocky shoreline arcs (0.900–1.190 km and 1.380–1.670 km), and static service berths (1.0838 and 1.5167 km). This file is not loaded by the game.

Runtime sources: [circuit-scene.ts](../../src/circuit-scene.ts), [harbor-rocky-waterfront.ts](../../src/harbor-rocky-waterfront.ts), [harbor-service-berths.ts](../../src/harbor-service-berths.ts), and [circuit-track.ts](../../src/circuit-track.ts). The model uses meters and the right-handed conversion `(x, y, z) → (x, -z, y)` from Three.js. The 37 named pier components have independent pivots and retain the vertex color palette. At runtime their 444 triangles are combined into one opaque mesh, created on first detailed-quality entry, hidden on Low, and culled by the camera.

Two clean Blender reopens verified that the original 12 objects and their geometry, hierarchy, UVs, color, normals, and materials are preserved. The 37 additional parts match runtime triangle winding and world vertex positions to within 0.066 mm. Game lighting, moving vessels, and foam are separate; no dynamic entities are included in this snapshot.

- Blender SHA-256: `d142966b45274aed94be4c0e26b19d358054bacd43f24a969754689f878857f3`
- Service berth mesh export SHA-256: `d16f4dc9a5a2439ba763142be680345d14fec81643e4a5a27990505f486d1656`
