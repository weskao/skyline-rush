# Frostbite Canyon · grounded crystal ridges

The companion `frostbite-sentinel-ridges.blend` is generated from the same
world-positioned mesh buffers used by the race. The three editable groups
contain 18 tapered prisms, with baked facet colors and solid depth. Bases are
lowered into the drawn snow. The game culls the groups at distance and uses its
own procedural geometry, so this Blender master adds no runtime download.
It is not the map-wide ice, terrain, or roadway model.

Build with repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-frostbite-canyon/build-sentinel-ridges.py
```
