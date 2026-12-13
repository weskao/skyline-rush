"""Coastal Horizon: warm lighthouse, rockfall mesh, seawall joints and bay furniture."""
from mesh import shade
from math import radians
LIME=(.73,.696,.603); MORTAR=(.32,.30,.245); OCHRE=(.54,.49,.39)
RUST=(.65,.21,.14); METAL=(.22,.232,.209); ASPHALT=(.32,.32,.29)
GLASS=(.93,.59,.25); GRASS=(.54,.47,.20); FOAM=(.61,.65,.61)


def beacon(k):
    k.pipe(0,0,0,2.13,.35,MORTAR,n=16)
    k.pipe(0,0,.35,1.94,.49,OCHRE,1.85,16)
    k.pipe(0,0,.84,1.77,7.52,LIME,1.05,20)
    k.pipe(0,0,7.84,1.29,.22,RUST,1.26,20)
    k.pipe(0,0,8.36,1.39,.26,METAL,n=16)
    k.pipe(0,0,8.62,1.12,1.04,GLASS,1.07,12,glow=True)
    k.pipe(0,0,9.66,1.33,.19,RUST,1.33,14)
    k.pipe(0,0,9.85,1.33,.66,RUST,.18,14)
    k.pipe(0,0,10.51,.06,.53,METAL,n=8)
    for x,y in ((0,1.1),(0,-1.1),(1.1,0),(-1.1,0)):
        k.pipe(x,y,8.57,.039,1.09,METAL,n=6)
    for z,y in ((1.07,-1.76),(3.7,-1.51),(6.0,-1.22)):
        k.box(0,y,z,.38,.12,.48,MORTAR)
        k.box(0,y-.073,z+.055,.21,.035,.34,GLASS,glow=True)


def slope(k):
    k.box(0,.39,0,13.7,1.54,.24,MORTAR)
    for j in range(7):
        for i in range(11):
            x=(i-5)*1.22
            y=.48+.16*j+((i*7+j*9)%5)*.13
            z=.23+j*.58
            k.box(x,y,z,1.08+((i+j*5)%5)*.057,1.22,.56+((i*5+j)%4)*.04,shade(OCHRE,i+j*21),radians(((i*11+j*9)%15)-7))
    for x in (-6.2,-3.1,0,3.1,6.2):
        k.box(x,-.51,1.03,.27,.16,.29,METAL)
        k.box(x,.17,3.77,.26,.16,.27,METAL)
    for i in range(21):
        x=-6.3+i*.61
        k.beam((x,-.42,.38),(min(6.33,x+1.56),.07,4.18),.033,.04,METAL)
        k.beam((x,-.42,.38),(max(-6.33,x-1.56),.07,4.18),.033,.04,METAL)
    for z,y in [(1.18,-.34),(2.37,-.18),(3.54,-.03)]:
        k.box(0,y,z,12.62,.058,.058,METAL)


def seawall(k):
    k.box(0,.19,0,15.2,1.42,.28,MORTAR)
    for i in range(8):
        x=(i-3.5)*1.87
        k.box(x,.23,.27,1.838,1.32,1.12,shade(OCHRE,i))
        k.box(x,.18,1.38,1.815,1.52,.207,shade(LIME,i))
        k.box(x-.64,-.61,.58,.43,.25,.16,METAL)
        k.box(x-.64,-.74,.619,.25,.024,.077,GLASS,glow=True)
        k.box(x,-.85,.12,1.83,.36,.078,RUST if i%2==0 else LIME)
        for j in range(3):
            k.box(x+.11+j*.057,-.475,.45,.026,.11,.42,shade(MORTAR,i+j))


def bay(k):
    k.box(0,0,0,12.25,1.68,.12,MORTAR)
    for i in range(14):
        x=(i-6.5)*.86
        k.box(x,-.77,.08,.851,.24,.142,RUST if i%2==0 else LIME)
    for x in (-5.52,-2.71,0,2.71,5.52):
        k.box(x,-.12,.08,.12,.16,.92,LIME)
        k.box(x,-.21,.74,.073,.028,.13,RUST)
    for i in range(25):
        x=(i-12)*.477
        for j in range(4):
            k.beam((x, .43+(i%3)*.08,.11),(x-.07+j*.065,.58,.3+((i*13+j*7)%8)*.05),.075,.05,shade(GRASS,i+j))
    k.box(0,.50,.11,11.95,.17,.16,FOAM)


PANELS=[('Lighthouse rise beacon with illuminated optics',beacon),('Windward cliff rockfall mesh and anchors',slope),
        ('Sea-wall turn masonry panels, curb and drain hardware',seawall),('Sheltered bay edge, windblown grass and delineators',bay)]
EMISSION=(.85,.55,.26)
