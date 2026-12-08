# Taipei office arcade · editable source

`taipei-runtime-office.blend` is built from the original scene components
before the game merges them into its five material batches. It contains the
recessed ground-level front, eight linked arcade arches and the deeper
central entrance. Shared mesh datablocks preserve component reuse and can
be replaced or scaled independently. The runtime uses the same source and
does not download this Blender file or add collisions.

Build with repository dependencies, Node 22.18+ and Blender 4.3+:

```sh
blender -b --python-exit-code 1 -P assets-src/track-atlas-taipei/build-runtime-office.py
```

This file contains the office, not the larger streetscape, palms, or asphalt.
