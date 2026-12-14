# Harbor Circuit editable runtime layout

`harbor-runtime-layout.blend` is an editable Blender 5.2.5 LTS snapshot derived from the current Harbor Circuit runtime geometry on this branch. It includes the loop, strips, shared rail data, preserved ground and beacon, outer water, and both rocky shoreline arcs. The shoreline arcs are 0.900–1.190 km and 1.380–1.670 km. This file is not loaded by the running game.

The runtime sources are [circuit-scene.ts](../../src/circuit-scene.ts), [harbor-rocky-waterfront.ts](../../src/harbor-rocky-waterfront.ts), and [circuit-track.ts](../../src/circuit-track.ts). The Blender snapshot retains color attributes and UVs and uses meter units. The scene uses a right-handed rotation of 90 degrees about X from Three.js axes.

A fresh Blender reopen checked all 12 object transforms, 10 mesh objects, 22,904 object-level triangles, per-polygon winding, UV coordinates, custom normals, material tint, shared guardrail data, and shore/rock memberships versus the exact runtime export. Lighting/fog in the game and final editable visual parity are separate checks. Planned docks, moving vessels and foam are not in this snapshot.

- Blender SHA-256: `bf5e861d479f34a3199226bd4ec1f29fb4d55857fc27f9399ebcfd88cd91a013`
- Runtime geometry snapshot SHA-256: `dcecc6905f3ecdf67621c992839b346d3c8cb2bf304ce498a4fa2fc39d3520b0`
