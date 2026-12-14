"""Open one already-loaded Blender file from an empty folder and verify independent scene evidence."""
from collections import Counter
import json
import sys
from pathlib import Path
import bpy
from mathutils import Matrix

a=sys.argv[sys.argv.index('--')+1:]
doc=json.loads(Path(a[0]).read_text())
source=Path(bpy.data.filepath)
s=bpy.context.scene
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));CI=C.inverted()
def coords(p):return (p[0],-p[2],p[1])
def chk(got,expected,tol=.002):
    assert len(got)==len(expected),(len(got),len(expected))
    assert max(abs(a-b) for a,b in zip(got,expected,strict=True))<tol,(got,expected)
assert s['source_revision']==doc['revision'] and s['source_flavor']==doc['mode']
assert len(bpy.data.libraries)==0
assert not (source.parent/'../neon-city/neon-city.blend').exists(),'not a standalone relocation'
all_placed=Counter()
for n,p in enumerate(doc['placements']):
    o=bpy.data.objects[f"{p['piece']} {p['station']:08.2f} {n:04}"]
    assert o.data['runtime_node']==p['node'] and o.data['native_master_relative_to_layout'].startswith('//../neon-')
    raw=p['matrix']
    expected=C @ Matrix(tuple(tuple(raw[r+c*4] for c in range(4)) for r in range(4))) @ CI
    chk([v for r in o.matrix_world for v in r],[v for r in expected for v in r])
    all_placed[o.users_collection[0].name]+=1
assert all_placed==Counter(doc['checks']['bySector'])
rowIndex={r['station']:n for n,r in enumerate(doc['road']['rows'])}
pavement=[o for o in s.objects if 'first_render_row_m' in o]
assert len(pavement)==9
for o in pavement:
    a=rowIndex[o['first_render_row_m']];b=rowIndex[o['last_render_row_m']]
    expected=[coords(row['xyz'][i:i+3]) for row in doc['road']['rows'][a:b+1] for i in (0,3)]
    assert len(o.data.vertices)==len(expected)
    for v,xyz in zip(o.data.vertices,expected,strict=True):chk(v.co,xyz)
    assert len(o.data.polygons)==2*(b-a)
for section in doc['physical']['flight']:
    f=bpy.data.objects[f"Actual stepped takeoff / shortcut / landing {section['from']}–{section['to']} m"]
    assert f['landing_m']==section['landingAt'] and f['coverage_m']==section['metres']
    p=f.data.splines[0].points
    assert len(p)==len(section['trace'])
    for v,expected in zip(p,section['trace'],strict=True):chk(v.co[:3],coords(expected['xyz']))
for a in doc['physical']['runout']:
    o=bpy.data.objects[f"+{a['after']} m • verified finished car"]
    assert o['phase']=='finished' and o['odometer_m']==doc['finish']
    chk(o.location,coords(a['xyz']))
packed=sum(bool(i.packed_file) for i in bpy.data.images)
assert packed==(11 if doc['mode']=='packed-preview' else 0)
print('NEON_RELOCATED_FULL_AUDIT',json.dumps({'mode':doc['mode'],'objects':len(s.objects),'sectorCounts':dict(all_placed),
 'roadRows':len(rowIndex),'packedMaps':packed,'flightProbes':[len(f['trace']) for f in doc['physical']['flight']],
 'finishAnchors':[r['after'] for r in doc['physical']['runout']],'bytes':source.stat().st_size}))
