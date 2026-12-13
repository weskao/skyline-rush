# Skyfall Archipelago waterfall carriers

`skyfall-runtime-cascades.blend` contains the exact three water-carrier
surfaces and three cliff lips. The lips share an editable mesh. All six
objects preserve their race placement; the water surfaces preserve the UV
layout for the runtime shader. Blender shows a static preview material,
not the animated waterfall shader used in the race. No additional asset
is loaded by the game.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/build-runtime-cascades.py
```

The three crests remain at their authored road chainages. Their carriers
and lips now sit 92–102 m from the sampled centerline and turn toward
the approach instead of presenting almost edge-on. All-surface clearance,
the existing falling UV flow, and the shared runtime material are kept.

```sh
python assets-src/verify-track-atlas-layouts.py --runtime skyfall-archipelago
```
