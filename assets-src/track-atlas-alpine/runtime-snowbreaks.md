# Alpine Rail Pass snowbreaks

`alpine-runtime-snowbreaks.blend` contains 187 linked wooden posts,
slats and braces spread over 17 snowbreak sections. The right and left
slopes are grouped separately. Ground fitting and slope rotation come
from the same runtime placement code, before GPU instancing. The asset
does not change any race geometry or add a download.

```sh
blender -b --python-exit-code 1 -P assets-src/build-runtime-world-tour-landmark.py -- alpine-snowbreaks
```
