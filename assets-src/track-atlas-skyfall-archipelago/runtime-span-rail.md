# Skyfall Archipelago · lit open spans

The outer rail and lamps of the open spans between the forks and the two cable
bridges: local metres 690–2300 of `a-ground` (race km 2.974–4.584), and
80–505 and 1190–1900 of `midway-one` (race km 5.235–5.660 and 6.345–7.055).
Lamps stand every 68 m on alternate edges, the same rhythm as on the bridges;
each arm stops over the outer shoulder, 5.6 m above the deck.

`skyfall-runtime-a-ground-rail.blend` and `skyfall-runtime-midway-one-rail.blend`
hold five editable stream sections each. The rail palette is the descent rail's,
plus one vertex group for the warm lamp lenses. In Medium/High the game merges
the same faces into the existing opaque deck-side mesh, so the spans add no
draw. Low is unchanged. Scenery only: no road contact or collision.

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-runtime-span-rail.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-route-layout.py
python3 assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago
```
