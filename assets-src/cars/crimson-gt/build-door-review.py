"""Rebuild the original GT shell into a separate, editable door review with keyframes.

blender -b --factory-startup --python-exit-code 7 -P assets-src/cars/crimson-gt/build-door-review.py
This never overwrites the original baked master or the game's optimized GLBs.
"""
from pathlib import Path
import runpy
import sys

here=Path(__file__).resolve().parent
builder=here/'build.py'
script=builder.read_text()
start,save=script.rsplit("\nbpy.data.libraries.write",1)
assert "crimson-gt.blend" in save
exec(compile(start,str(builder),'exec'),{"__name__":"__main__","__file__":str(builder)})
args=sys.argv
try:
    sys.argv=['build-door-review.py','--',str(here/'crimson-gt-door-review.blend'),'--gt']
    runpy.run_path(str(here.parent/'roadster2'/'build-door-review.py'),run_name='__main__')
finally:
    sys.argv=args
