# Skyfall Archipelago waterfall carriers

`skyfall-runtime-cascades.blend` contains five placed water carriers and
five cliff-lip instances of a single editable mesh. Low uses only the
three primary cascades. The water surfaces preserve the UV layout for
the runtime shader. Blender shows a static preview material, not the
animated waterfall shader used in the race. No additional asset is
loaded by the game.

The third carrier in the detailed layout seats its crest and first
falling row on the faceted descent lip. Only twelve local coordinates
move; the lower drop, UVs, topology, and instance transforms are unchanged.
Low keeps the original carrier.

With the repository dependencies, Node 22.18+, and the Blender release
named by `make -s blender-version`:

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
