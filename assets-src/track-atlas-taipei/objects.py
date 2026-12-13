"""Taipei Heritage: palace masonry, North Gate, red temple lights, riverside concrete."""
from mesh import shade
CREAM=(.69,.55,.39); MORTAR=(.30,.24,.21); BRICK=(.53,.24,.17)
OLD=(.39,.35,.31); GREEN=(.24,.28,.13); GLAZED=(.38,.20,.13)
WOOD=(.29,.12,.071); SHADOW=(.078,.066,.060); GOLD=(.74,.51,.22)
RED=(.71,.18,.115); LAMP=(1,.65,.24)


def pavers(k,w=8,d=2.2):
    k.box(0,0,0,w,d,.21,MORTAR)
    for i in range(round(w/.65)):
        for j in range(3):
            k.box(-w/2+(.5+i)*w/round(w/.65),-.67+j*.66,.21,w/round(w/.65)-.024,.636,.065,shade(OLD,i+j*17))


def palace(k):
    pavers(k,12)
    k.masonry(.34,.27,11.9,2.55,MORTAR,BRICK,(.49,.24),relief=False)
    k.box(0,.34,2.82,12,1.2,.25,CREAM)
    for x in [-5.6,-3.45,-1.15,1.15,3.45,5.6]:
        k.box(x,-.04,.23,.45,.96,3.48,CREAM)
        k.box(x,-.04,2.96,.72,1.13,.3,GOLD)
    for x in [-4.54,-2.3,0,2.3,4.54]:
        k.box(x,-.15,.55,1.13,.15,1.62,SHADOW)
        k.arch(x,-.20,1.64,.58,.52,.2,.14,CREAM,8)
        k.box(x,-.30,.56,1.4,.32,.16,CREAM)
        for j in (-.38,0,.38): k.box(x+j,-.25,.73,.049,.14,.98,GOLD)
    for i in range(19):
        k.box(-5.7+.63*i,.22,3.07,.19,.28,.49,shade(CREAM,i))
    k.box(0,.22,3.54,12,.63,.14,CREAM)
    for x in (-4.5,0,4.5):
        k.pipe(x,-.97,.27,.16,2.46,SHADOW,.06,8)
        k.box(x,-.97,2.65,.26,.29,.19,LAMP,glow=True)
        k.pipe(x,-.97,2.85,.23,.13,SHADOW,.14,8)


def gate(k):
    for x in (-3.9,3.9):
        k.box(x,0,0,3.4,2.35,.28,OLD)
        for j in range(6):
            for i in range(3):
                k.box(x+(i-1)*1.08,0,.27+j*.43,1.058,2.1,.405,shade(OLD,i+11*j))
        k.box(x,0,2.88,3.7,2.39,.38,CREAM)
    k.arch(0,0,2.25,2.24,1.4,.42,2.05,OLD,11)
    k.box(0,.07,3.89,11.42,2.8,.26,CREAM)
    k.box(0,.06,4.13,10.83,2.42,1.18,BRICK)
    for x in (-3.5,0,3.5):
        k.box(x,-1.18,4.30,1.18,.07,.75,SHADOW)
        for j in range(4): k.box(x-.46+.31*j,-1.24,4.31,.037,.08,.7,GOLD)
    for rows in range(5):
        k.box(0,.06,5.30+rows*.13,12-rows*.36,3.4-rows*.53,.13,GLAZED)
    for x in (-5.82,5.82):
        sign=1 if x>0 else -1
        k.beam((x-sign,.02,5.4),(x+sign*.23,.02,5.84),.19,.38,GLAZED)
    for i in range(21):
        k.box(-5.5+i*.55,-1.66,5.27,.29,.35,.10,shade(RED,i))


def market(k):
    pavers(k,10.8,3)
    for x in (-4.8,-2.37,0,2.37,4.8):
        k.box(x,-.58,.21,.24,.26,3.34,WOOD)
        k.box(x,-.58,.4,.36,.44,.18,CREAM)
    k.box(0,-.36,3.49,10.43,1.23,.26,WOOD)
    for i in range(6):
        k.box(0,-.29,3.72+i*.085,10.81-i*.19,2.59-i*.31,.095,shade(GLAZED,i))
    for i in range(24):
        k.box(-5.25+i*.453,-1.54,3.65,.18,.18,.11,shade(RED,i))
    for x in (-3.55,-1.18,1.18,3.55):
        k.pipe(x,-1.12,3.03,.025,.4,GOLD,n=6)
        k.pipe(x,-1.12,2.77,.16,.09,RED,.24,10)
        k.pipe(x,-1.12,2.86,.24,.27,RED,.19,10)
        k.pipe(x,-1.12,3.13,.19,.06,GOLD,.14,10)
        k.box(x,-1.337,2.96,.08,.031,.09,LAMP,glow=True)
        k.box(x,.12,.24,1.43,.8,1.02,WOOD)
        k.box(x,.12,1.24,1.63,.96,.12,GOLD)
        for j in (-.5,0,.5): k.box(x+j,.33,1.36,.28,.43,.19,shade(GREEN,int(j*99)))
    for i in range(8):
        k.box(-4.47+i*1.28,1.23,.275,1.20,.49,.62,RED if i%2==0 else CREAM)
        k.box(-4.47+i*1.28,1.23,.887,1.2,.31,.13,RED if i%2==0 else CREAM)


def river(k):
    pavers(k,13,1.86)
    k.masonry(.02,.22,12.9,1.15,MORTAR,OLD,(1.9,.41),.63)
    k.box(0,.22,1.33,13,.87,.15,CREAM)
    for x in (-5.9,-3.5,-1.18,1.18,3.5,5.9):
        k.box(x,-.18,.26,.15,.25,1.05,CREAM)
        k.box(x+.51,-.183,.61,.52,.16,.23,SHADOW)
        k.box(x+.51,-.270,.659,.35,.045,.108,LAMP,glow=True)
        k.box(x+.39,-.63,.29,.57,.24,.034,SHADOW)
        for j in range(5): k.box(x+.18+j*.11,-.63,.302,.024,.24,.036,OLD)
    for i in range(3):
        k.box(0,.37,1.48+.23*i,12.8,.058,.053,SHADOW)
    for x in (-5.9,-3.5,-1.18,1.18,3.5,5.9):
        k.pipe(x,.37,1.48,.048,.58,SHADOW,n=8)

PANELS=[('Presidential Office recessed brick arcade',palace),('Historic gate with stone voussoirs and roof',gate),
        ('Temple market lantern stall and chicane barrier',market),('Riverside illuminated stone coping and railing',river)]
EMISSION=(1,.31,.07)
