"""Canyon Skyway, original modular/opaque Blender assets, metres."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from mesh_tools import Kit, export

ROCK = ('904126', 'ae5635', 'c47149', 'b06140', '9d4d32', 'd08759')
SHADE = ('643421', '833f26', 'a2593a', 'b96946')
TALUS = ('aa6745', 'ba7853', 'ce9166', '8c4c31')
CONCRETE = ('a99885', '958878', '9d8b78', 'bcad95')
METAL = '5d534c'
YELLOW = 'd1a449'
BLACK = '35302b'


def stratum(kit, x,y,z,w,d,h, shade):
    kit.rock(x,y,z,w,d,h,shade,sides=8,taper=.91)


def jersey(kit, x, y, w, paint=False):
    # Stepped two-slope Jersey wall: an aligned run can be instanced.
    rings=[]
    for dz, depth in [(0,.94),(.19,.91),(.57,.55),(1.,.39)]:
        rings.append([(x+a*w/2,y+b*depth/2,dz) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    kit.rings(rings, CONCRETE)
    if paint:
        kit.block(x,y-.205,.68,w*.68,.048,.26,YELLOW)


def ballast(kit, x, y, count, spread=1.3):
    for _ in range(count):
        w=kit.rng.uniform(.17,.72)
        kit.rock(x+kit.rng.uniform(-spread,spread),y+kit.rng.uniform(-.45,.45),0,w,w*.69,w*.55,TALUS,sides=5)


def canyon_cut():
    k=Kit(527)
    for x,z,w,offset in [(-5.2,5.7,5.3,.5),(-.2,7.2,5.5,.1),(4.9,5.35,5.8,-.5)]:
        for b,frac in enumerate((.25,.16,.23,.13,.23)):
            base = z * sum((.25,.16,.23,.13,.23)[:b])
            stratum(k,x+(b%3-1)*.34,1.5+offset,base,w*(1-.048*b),4.6-b*.33,z*frac,
                    ROCK if b%2==0 else SHADE+ROCK[2:4])
        ballast(k,x,-.65,13,2.3)
    for i,x in enumerate((-4.1,-1.4,1.4,4.1)):
        jersey(k,x,-2.28,2.53,i in (0,3))
    return k


def broken_span():
    k=Kit(843)
    # Single remnant, not a new road: unequal broken cantilevers, bearing
    # plates, straight support piers, dark snapped rebar along the tip.
    for x,h in ((-4.1,4.45),(1.2,3.85)):
        k.block(x,0,0,2.45,2.9,.38,'887d70')
        k.block(x,0,.32,1.57,1.93,h-.32,'a59380')
        k.block(x,0,h,2.26,2.72,.45,'857663')
        for yy in (-.88,.88):
            k.block(x,yy,h+.44,1.8,.32,.23,METAL)
    for j,y in enumerate((-1.38,-.46,.46,1.38)):
        tip=(4.35,5.17,3.93,4.6)[j]
        k.block((tip-5.9)/2,y,4.3,tip+5.9,.42,.72,'81715e')
        start=tip-.92
        ring_a=[(start,y-.47,4.92),(tip+.31,y-.47,4.94),(tip-.16,y+.47,4.91),(start,y+.47,4.95)]
        ring_b=[(start,y-.47,5.31),(tip+.20,y-.47,5.31),(tip-.29,y+.47,5.31),(start,y+.47,5.31)]
        k.rings([ring_a,ring_b],CONCRETE)
        for q in (-.24,.2):
            k.beam((tip-.04,y+q,5.02),(tip+.63,y+q*.7,4.88),.055,.055,METAL)
    k.block(-3.37,0,4.9,5.1,3.76,.4,'aba08a')
    k.block(-2.80,0,5.31,5.8,3.45,.10,'63574d')
    k.block(-2.54,0,5.415,5.3,.095,.016,YELLOW)
    return k


def hairpin_edge():
    k=Kit(852)
    for i,x in enumerate((-4.1,-1.4,1.4,4.1)):
        jersey(k,x,.1,2.64,i in (0,3))
    # Inlet on a grounded curb, separate metal grates and visible gap shadow.
    k.block(0,-.54,.05,10.9,.42,.14,'807261')
    k.block(-.25,-.55,.194,2.1,.31,.026,BLACK)
    for i in range(12):
        k.block(-1.18+i*.17,-.55,.223,.074,.32,.034,METAL)
    for x in (-2.7,2.7):
        k.block(x,.3,0,.2,.23,2.37,METAL)
    k.block(0,.21,1.42,7.04,.15,.97,BLACK)
    for x in (-2.5,-1.26,0,1.26,2.5):
        k.chevron(x,.124,1.9,1.02,.7,YELLOW)
    for x in (-4.9,4.8):
        ballast(k,x,1.36,9,.9)
    return k


def mesa_spires():
    k=Kit(116)
    for x,y,w,d,h in [(-4.8,-.1,5.4,5.6,5.3),(-.8,.66,5.3,6.9,9.5),(4.7,1.2,5.9,4.7,6.8)]:
        strata=(.32,.23,.17,.14,.14)
        for j,span in enumerate(strata):
            stratum(k,x+j*.18,y-j*.09,h*sum(strata[:j]),w*(1-.102*j),d*(1-.112*j),h*span,
                    TALUS if j in (0,4) else ROCK if j%2==0 else SHADE)
        ballast(k,x,-2.,10,1.58)
    return k


if __name__ == "__main__":
    export([canyon_cut(),broken_span(),hairpin_edge(),mesa_spires()], HERE, .85)
