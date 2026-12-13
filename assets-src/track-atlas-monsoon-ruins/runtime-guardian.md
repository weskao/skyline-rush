# Monsoon Ruins guardian sanctuary

`monsoon-guardian-race.blend` captures the sanctuary actually drawn near
5.300 km, with 30 editable stone pieces. It preserves the placed mesh,
baked patina, recessed pillar panels and chipped stair lips. The game uses
its original opaque meshes and does not download this authoring copy.
The surrounding trees, terrain and rain are not part of the file.

With the repository dependencies, Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-monsoon-ruins/build-runtime-guardian.py
```
