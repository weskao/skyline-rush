# Stormline Megacity roadside detail kit

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-stormline-megacity/build.py
python3 assets-src/track-atlas-volcanic-crown/verify.py stormline-megacity
```

Match the [existing imagery and detail sheet](../../docs/designs/3d-pipeline/track-profiles/stormline-megacity/TODO.md):
four original mesh assemblies for the rain-boulevard façade/drains, flood
retaining wall and rail, double-level service canopy, and substation fencing and
transformer insulators. Cyan and amber colour accents are painted surface
detail, not lights, lightning or emissive overlays.

The editable Blender master lays out the stations for review. At runtime use
one of the four named root meshes, all export at the origin with a centered
X/Z footprint and Y=0 base. Authored frontage faces GLB +Z. All four use one
shared opaque PBR vertex-colour material. Use as offset visual-only modules;
they do not change the raced road, flood surface, bridge clearance or collision.
`-- /absolute/review-folder` adds Blender-only renders; it does not do WebGL QA.
