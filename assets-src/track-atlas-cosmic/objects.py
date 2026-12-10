"""Cosmic Orbit: dark spacecraft structure, purple emissive guides and amber dock fixtures."""
from mesh import shade
from math import pi, sin, cos, radians
DECK=(.26,.25,.30); ARMOR=(.24,.245,.303); PANEL=(.40,.385,.47)
METAL=(.52,.47,.53); DARK=(.12,.13,.177)
PURPLE=(.80,.45,.99); GRAY=(.50,.46,.56); AMBER=(.99,.62,.265)


def bulkhead(k):
    k.box(0,.32,0,14.3,2.35,.28,DECK)
    for i in range(7):
        x=(i-3)*2.01
        k.box(x,.49,.27,1.98,1.67,2.38,shade(ARMOR,i))
        k.box(x,-.42,.61,1.89,.22,1.72,shade(PANEL,i))
        k.box(x,-.65,.91,1.31,.24,.55,DARK)
        for j in range(5): k.box(x+(j-2)*.192,-.782,1.06,.041,.062,.259,METAL)
        k.box(x,-.42,2.2,1.68,.31,.28,PANEL)
        k.box(x,-.81,.367,1.43,.035,.113,PURPLE,glow=True)
        k.box(x+.91,-.53,.53,.068,.15,1.65,METAL)
    k.box(0,.49,2.63,14.18,2.15,.22,METAL)


def relay(k):
    for x in (-4.19,4.19):
        k.box(x,.18,0,2.65,3.25,.32,DARK)
        k.box(x,.17,.32,1.46,1.89,2.02,ARMOR)
        k.box(x,-.78,.65,.34,.16,1.19,PURPLE,glow=True)
    for i in range(16):
        a=i*pi/8; b=(i+1)*pi/8
        s=(4.11*cos(a),0,5.15+4.05*sin(a))
        e=(4.11*cos(b),0,5.15+4.05*sin(b))
        k.beam(s,e,.55,.61,shade(ARMOR,i))
        if i%4!=0: k.beam((s[0],-.34,s[2]),(e[0],-.34,e[2]),.183,.124,PURPLE,True)
    for x in (-3.77,3.77):
        k.box(x,0,2.29,.48,.56,1.77,ARMOR)
        k.box(x,-.29,3.22,.34,.035,.66,PURPLE,glow=True)


def tunnel(k):
    for y in (-1.42,1.42):
        for x in (-5.05,5.05):
            k.box(x,y,0,1.69,1.37,.35,DARK)
            k.box(x,y,.35,.76,.81,3.95,ARMOR)
            s=1 if x>0 else -1
            k.beam((x,y,4.25),(x-s*1.39,y,5.55),.71,.81,ARMOR)
            k.box(x-s*.399,y-.32,1.42,.065,.14,1.83,PURPLE,glow=True)
        k.box(0,y,5.39,7.72,.86,.52,ARMOR)
        for x in (-2.5,-.83,.83,2.5):
            k.box(x,y-.44,5.44,.56,.035,.145,PURPLE,glow=True)
    for x in (-4.98,4.98): k.box(x,0,2.23,.34,2.88,4.4,PANEL)


def docking(k):
    outline=[(-4.7,0),(-4.7,3.84),(-3.16,5.38),(3.16,5.38),(4.7,3.84),(4.7,0)]
    for y in (-1.46,.38,1.35):
        for (x,z),(X,Z) in zip(outline,outline[1:]):
            k.beam((x,y,z),(X,y,Z),.78,.87,ARMOR)
            k.beam((x,y-.459,z),(X,y-.459,Z),.33,.05,METAL)
    for x in (-5.15,5.15):
        k.box(x,0,0,1.45,3.72,.52,METAL)
        k.box(x,0,.52,.53,3.48,3.21,DECK)
        k.box(x,-1.89,3.04,.21,.032,.40,AMBER,glow=True)
        k.box(x,-.93,.53,.34,.19,.651,PURPLE,glow=True)
    for i in (-2,-1,0,1,2):
        k.box(i*1.11,-1.96,5.32,.75,.038,.16,AMBER,glow=True)
        k.box(i*1.11,2.3,.014,.44,.61,.10,PANEL)


PANELS=[('Debris weave plated outer platform bulkhead',bulkhead),('Low-gravity open relay ring and relay bases',relay),
        ('Hyperdrive straight portal ribs and deck lights',tunnel),('Docking gate plated hatch and light guides',docking)]
EMISSION=(.31,.069,.73)
