# Skyfall Archipelago cable-stayed bridge

`skyfall-runtime-cable-bridge.blend` contains the exact native geometry of
the two crossings at approximately 5.665–5.975 km and 6.030–6.340 km.
Each crossing is a separate collection of 181 pieces with individual
origins, grouped into pylons, stays, sockets, deck steel, guard rails,
reflector channels, and fixed cyan inserts. The two collections share
the same seven material swatches. The file has scenery only: it embeds no replacement roadway,
physics surfaces, or additional asset that must download at race start.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-skyfall-archipelago/build-runtime-bridge.py
```
