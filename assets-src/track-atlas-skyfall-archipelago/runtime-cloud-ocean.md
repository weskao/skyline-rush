# Skyfall cloud ocean · editable source

The high-tier cloud layer uses 96 placed puffs. Each can be moved or scaled
independently; all share one mesh and a vertex color/opacity material. Edit the
`AtlasCloudRGBA` point attribute on that mesh to change the crown or underside
colour and transparency. Blender stores the still pose. The game drifts the
existing batch slowly and parks it in reduced-motion mode.

Regenerate with Node 22.18+ and Blender 4.3+:

```sh
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-runtime-cloud-ocean.py
blender -b -t 2 --python-exit-code 1 \
  -P assets-src/track-atlas-skyfall-archipelago/build-route-layout.py
```

The road, flight paths and physics are unchanged. The Blender file is an
editable reference; it is not a second browser download.
