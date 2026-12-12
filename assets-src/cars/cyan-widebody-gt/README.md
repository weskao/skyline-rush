# Cyan Widebody GT / 蒼鋒 GT

Original authored 3D interpretation of the owner-provided rear-quarter concept, stored as `reference.webp`. The front and hidden surfaces are inferred; the mesh is stylized, not a photogrammetric copy.

- Graphite paint, dark aero surfaces, cyan trim, flared wheel arches, coupe greenhouse, raised rear wing.
- Four red ring tail lamps and four hollow metallic exhausts in two outboard pairs. Named exhaust pivots drive the existing rear-port VFX.
- Shared Roadster wheel/wing/lift pivots, model cache and procedural fallback. No physics or handling change. Doors are not animated in this first version.
- Runtime geometry is material-batched, without textures. Low LOD uses independently reduced section and ring counts.
- Blender 4.3.2 / glTF I/O 4.3.47; glTF Transform 4.5.1 (meshopt).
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
- [x] High: 33,292 triangles / 240,824 bytes; Low: 13,926 triangles / 118,292 bytes; 53 mesh draws each before renderer effects.
- [x] Two pairs of exhausts and four ring lamps; wheel pivots and independently simplified LOD regression tests.
- [ ] Actual desktop/mobile game capture, cross-track/road-contact and thermal review, and art sign-off.
- [ ] Exact-HEAD full CI; no merge, release, or cloud rules deployment until approved.
