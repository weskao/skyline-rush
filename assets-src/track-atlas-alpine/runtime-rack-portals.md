# Alpine Rail Pass paired rack tunnels

`alpine-runtime-rack-portals.blend` contains the opaque runtime mouth, lining,
and mountain envelope at 3.206 and 4.888 km. Both openings have a deep lining
behind the live rails, with the underlying rail ends recessed into shadow.
The two portals are separate from the roadway and do not change collision or
how the background train runs. Use the original high-quality color and
placement when editing the streamed sections. Each bore has three amber
crown fittings along its first 23 metres. Blender stores the fixture meshes
and colors; the existing in-game bank material adds the small emissive
accent in medium/high quality. Neither version adds a light source or
changes the train clearance. Both rear closures have a tapered granite
heel reaching the measured hillside below the rack floor; the support
never enters the driving corridor.

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-alpine/build-runtime-granite.py -- --rack-portals
```

To verify the copies embedded in the portable route after rebuilding it:

```sh
blender -b assets-src/track-atlas-alpine/alpine-route-layout.blend -t 2 --python-exit-code 1 -P assets-src/track-atlas-alpine/verify-runtime-rack-portals.py
```
