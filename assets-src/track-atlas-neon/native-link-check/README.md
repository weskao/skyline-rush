# Neon Downtown native master linkage

This separate authoring derivative preserves the earlier standalone compact shipping-GLB comparison. The files serve different purposes:

- Canonical `neon-downtown-route-layout.blend`: live relative links to existing `../neon-city/neon-city.blend` and `../neon-landmarks/neon-landmarks.blend`. The existing master materials load their 11 repo-tracked authored texture atlas files. Commit no duplicate masters, maps or texture conversions for this scene.
- Temporary `neon-downtown-shipping-comparison.blend`: stand-alone compact shipping-geometry comparison. The runtime GLBs remain independently authoritative for game visuals and shipping topology.

Blender 5.2.5 directly compared all 77 native LOD mesh nodes to the same pinned shipping GLB meshes in a common metre frame. Across the 35 placed LOD0s the worst bidirectional nearest geometry vertex error was 12.312 mm (tall skyline spire), max bounding extent error 5.911 mm, matching UV corners differ at most .00018. There were 33 exact post-quantization triangle multisets. Lantern-span topology differs on 60 LOD0 faces in each direction but the unmatched triangle centroid/edge distance to the other surface stays within 1.022 mm; four Oldtown gate source faces project within 0.711 mm. All 11 authored atlas files and both master libraries were checked against published Git blob IDs. Current source native links are to demonstrably matching geometry, not an unrelated library. The native JPEG/PNG atlas texels are not asserted equal to runtime KTX2 texels after baking/compression, and the native route's lights/material nodes do not recreate the wet Three.js shader, LOD updates, weather, or gameplay.

Placement transforms use `T_shipping_instance × inverse(T_shipping_GLTF_node) × T_native_master_object` in the same Blender metre frame. This keeps the existing placement while leaving source vertex/model edits in the repathable library. Finite race, all road/ground cells, both actual flight traces, and +30/+95/+180 gantry-relative anchors remain untouched; their full Blender object/mesh/curve digest is identical to the earlier compact route snapshot. This does not make native edits automatically ship to the GLBs: future master edits still need authorized export and game validation.

## Reproduce

The existing route-layout tool's non-compact decoder produces the two `neon-*.editable-import.glb` comparison inputs in the chosen temp folder. From the checkout root, ensure both masters with repo-tracked textures exist:

```bash
tools=assets-src/track-atlas-neon/native-link-check
export NEON_NATIVE_PREVIEW_GLB_DIR=/path/to/temp/generated-comparison-glbs
work="$(mktemp -d)"
blender -b -t 1 --python-exit-code 1 --python "$tools/compare-native-shipping.py" -- "$work/geometry-uv-evidence.json"
blender -b -t 1 --python-exit-code 1 --python "$tools/native-links.py" -- build \
  /path/to/temp/neon-downtown-shipping-comparison.blend \
  assets-src/track-atlas-neon/neon-downtown-route-layout.blend
```

Native path checks allow the whole source tree to move without relinking. Keep the same relative `assets-src` layout when distributing this linked version. Use the independent compact/packed-preview snapshots when no repo tree is available. The managed proof runs used CPU-only Blender in background, with one thread.
