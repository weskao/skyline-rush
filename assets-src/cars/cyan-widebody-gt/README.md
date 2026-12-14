# Cyan Widebody GT / 蒼鋒 GT

Original authored 3D interpretation of the owner-provided rear-quarter concept, stored as `reference.webp`. The front and hidden surfaces are inferred; the mesh is stylized, not a photogrammetric copy.

- Graphite paint, dark aero surfaces, cyan trim, flared wheel arches, coupe greenhouse, raised rear wing.
- Four red ring tail lamps and four hollow metallic exhausts in two outboard pairs. Named exhaust pivots drive the existing rear-port VFX.
- Shared Roadster wheel/wing/lift pivots, model cache and procedural fallback. No physics or handling change.
- Both front-hinged doors use the shared hardware kit and preview rig on both LODs. The compact pin and leaf fit behind the front shut line. The design uses the hinge's limited travel and omits a separate check strap. The jambs and recessed latch follow the narrower paint flank. The fit drives the door cut through the body, glass and carbon/accent batches. `door_handle_l/r` carry the shut lines and flush pulls. The mirrors, B pillars and rear quarter glass stay fixed.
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
  pnpm exec gltf-transform optimize "$OUT/$ID$SUFFIX.glb" "$OUT/$ID$SUFFIX.opt.glb" --compress meshopt --texture-compress false --flatten false --join false --palette false --simplify false --instance false --prune false
done
node scripts/assets/check-glb.mjs "$ID" "$OUT/$ID.opt.glb" --promote
node scripts/assets/check-glb.mjs "$ID" "$OUT/$ID-low.opt.glb" --lod low --promote
cp "$OUT/$ID.blend" "assets-src/cars/$ID/$ID.blend"
```

Recalculate manifest hashes after regeneration (the source Blender file must correspond to the exported model). The reference is concept art, `rear-preview.webp` is an actual offline Blender render, not a game screenshot.

## Acceptance

- [x] Both GLBs are parseable and pass manifest geometry/material/size checks.
- [x] High has 37,756 triangles and 284,896 bytes. Low has 18,704 triangles and 164,968 bytes. Both package 59 mesh draws. The four hardware draws are visible only with the doors open, leaving 55 on the closed car.
- [x] Two pairs of exhausts and four ring lamps; wheel pivots and independently simplified LOD regression tests.
- [x] Garage door WebGL captures on desktop and at phone portrait and landscape viewports, including both LODs.
- [ ] Cross-track road contact, thermal review and art sign-off.
- [ ] Exact-HEAD full CI; no merge, release, or cloud rules deployment until approved.
