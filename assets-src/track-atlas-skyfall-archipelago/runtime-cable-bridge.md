# Skyfall Archipelago cable-stayed bridge

`skyfall-runtime-cable-bridge.blend` contains the exact native geometry of
the crossing at about 5.7 km. In Blender the 81 pieces have individual
origins and are grouped into pylons, stay cables, anchor sockets and deck
steel. The file has scenery only: it embeds no replacement roadway,
physics surfaces, or additional asset that must download at race start.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/build-runtime-bridge.py
```
