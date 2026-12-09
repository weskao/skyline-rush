# Volcanic Crown roadside detail kit

Build from repository root with Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-volcanic-crown/build.py
python3 assets-src/track-atlas-volcanic-crown/verify.py volcanic-crown
```

The four station assemblies are original procedural geometry matched to the
[existing imagery and detail sheet](../../docs/designs/3d-pipeline/track-profiles/volcanic-crown/TODO.md):
fractured basalt, steam-gallery frame/manifold, crusted lava runnel/guardrail,
and caldera pocket/retaining wall. Orange surface tones are static material
detail; the runtime's lava or fire effect is separate.

The editable Blender master parks the four objects in a review grid. The GLB
intentionally exports all station pivots at the origin; the caller selects the
node it needs. The four roots have one opaque lit primitive each, a single
shared texture-free vertex-colour material, metre units, bounds centered on
GLB X/Z, and support at Y=0. Authored frontage faces GLB +Z. These are offset
visual-only parts, not drivable surfaces or collision meshes.

The optional `-- /absolute/review-folder` after the build script renders the
four separate review angles. Those views verify the Blender assets only, not
the game camera, route clearance, effects or device performance. The builder
also supplies a shared mesh utility for the Stormline and Frostbite kits.
