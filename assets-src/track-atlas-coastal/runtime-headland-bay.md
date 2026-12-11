# Coastal Horizon race terrain

`coastal-headland-bay-race.blend` is an editable authoring snapshot of the
terrain actually drawn by the race. It includes both banks of the windward
headland and sheltered bay, continuing into the finish runoff. The two
collections contain the original 120 m segments, world placement and baked
vertex color; their geometry and materials are not a new game download.

With the repository dependencies, Node 22.18+, and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-coastal/build-runtime-headland-bay.py
```

The file is terrain only. It does not replace the four station GLBs, the
asphalt and guardrail meshes, physics, or the visual review checklist.
