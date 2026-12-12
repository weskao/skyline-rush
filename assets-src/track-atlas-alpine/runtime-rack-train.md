# Alpine Rail Pass · rack railway cars

The rack train file contains three editable car objects on the original
rail centreline. They share the exact game geometry and the `AtlasColor`
layer, including the warm trim, windows and bogies. The three placements
are the reduced-motion parked pose supplied by the race. The portable
route layout includes the parked train with the continuous slope and rail
assets; the timetable remains in the game.

To rebuild with Node 22.18+ and Blender 4.3+:

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-alpine/build-runtime-rack-train.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-alpine/build-alpine-layout.py
```
