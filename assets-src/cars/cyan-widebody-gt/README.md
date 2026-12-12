# Cyan Widebody GT / 蒼鋒 GT

Original authored 3D interpretation of the owner-provided rear-quarter concept, stored as `reference.webp`. The front and hidden surfaces are inferred; the mesh is stylized, not a photogrammetric copy.

- Graphite paint, dark aero surfaces, cyan trim, flared wheel arches, coupe greenhouse, raised rear wing.
- Four red ring tail lamps and four hollow metallic exhausts in two outboard pairs. Named exhaust pivots drive the existing rear-port VFX.
- Shared Roadster wheel/wing/lift pivots, model cache and procedural fallback. No physics or handling change.
- Garage doors: front-hinged, both sides, both LODs (`door-fit.json`, shared with `src/roadster-door-aperture.ts`). The leaf is cut at runtime from `body`, `glass_canopy` and the carbon/accent batches; `door_handle_l/r` hold the shut lines and flush pull. The B pillar follows the rear shut plane and the mirrors sit ahead of the front one. Guards: `tests/front-hinged-doors.test.js`, `tests/garage-door-contract.test.js`.
- Runtime geometry is material-batched, without textures. Low LOD uses independently reduced section and ring counts.
- Blender 5.2.3 / glTF I/O 5.2.41; glTF Transform 4.5.1 (meshopt).
- New separate catalogue entry; zero-star access on this feature branch for testing, with normal independent paint saving and cloud schema allowance. Existing cars remain unchanged.

## Rebuild

From repository root:

```sh
OUT="$(mktemp -d)"
ID=cyan-widebody-gt
blender --background --factory-startup --python "assets-src/cars/$ID/build.py" -- "$OUT"
for SUFFIX in "" "-low"; do
  pnpm exec gltf-transform optimize "$OUT/$ID$SUFFIX.glb" "public/models/cars/$ID/$ID$SUFFIX.glb" --compress meshopt --texture-compress false --flatten false --join false --palette false --simplify false --instance false --prune false
done
```

Recalculate manifest hashes after regeneration (the source Blender file must correspond to the exported model). The reference is concept art, `rear-preview.webp` is an actual offline Blender render, not a game screenshot.

## Acceptance

- [x] Both GLBs are parseable and pass manifest geometry/material/size checks.
- [x] High: 33,428 triangles / 243,428 bytes; Low: 14,348 triangles / 124,004 bytes (was 33,292 / 240,824 and 13,926 / 118,292 before the doors); 55 mesh draws each before renderer effects.
- [x] Two pairs of exhausts and four ring lamps; wheel pivots and independently simplified LOD regression tests.
- [ ] Actual desktop/mobile game capture, cross-track/road-contact and thermal review, and art sign-off.
- [ ] Exact-HEAD full CI; no merge, release, or cloud rules deployment until approved.
