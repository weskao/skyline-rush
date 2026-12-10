"""Use blender -b -t 2 --python PATH/build.py -- [PREVIEW.PNG]."""
import runpy, sys
from pathlib import Path

file=Path(__file__).resolve()
scene=file.parent.name.removeprefix('track-atlas-')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
sys.argv=['blender','--',scene,*args]
runpy.run_path(str(file.parent.parent/'track-atlas-taipei'/'build.py'),run_name='__main__')
