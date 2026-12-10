"""Aurora Pass: opaque snow, ice, concrete and Nordic conifer modules."""
from pathlib import Path
import math
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "track-atlas-canyon"))

from mesh_tools import Kit, export

SNOW=('c9d9e8','a7bed3','dbe7f0','869eb8')
ROCK=('424d62','5b677a','718099','4b5669')
ICE=('537a91','5a90a2','3c5974','82a6b7')
FIR=('274247','233b3e','334b50','2c484b','293936')
CONCRETE=('69727b','545f6c','87929d','abb1b4')
METAL='616d7a'
DARK='303b49'
AMBER='ebbb65'


def snowbank(k,x,y,w,d,h):
    k.rock(x,y,0,w,d,h,ROCK,sides=8,taper=.92)
    k.rock(x+.05,y,.48*h,w*1.014,d*1.042,.55*h,SNOW,sides=8,taper=.9)


def post(k,x,y,h=1.13):
    k.block(x,y,0,.23,.24,h,DARK)
    # The cap is painted retroreflective, not a light or transparent sprite.
    k.block(x,y,h-.23,.27,.28,.20,AMBER)
    k.block(x,y,h-.025,.29,.30,.06,SNOW[0])


def fir(k,x,y,h):
    k.block(x,y,0,h*.074,h*.074,h*.91,'4d4039')
    for i in range(6):
        z=(.12+i*.127)*h
        radius=(.231-i*.025)*h
        nh=h*(.335-.011*i)
        n=9
        a=k.rng.random()*.34
        angles=[a+math.tau*j/n for j in range(n)]
        extent=[k.rng.uniform(.74,1.14) for _ in angles]
        k.rings([[(x+math.cos(ang)*radius*extent[j]*s,y+math.sin(ang)*radius*extent[j]*s,z+hh)
                  for j,ang in enumerate(angles)] for hh,s in ((0,.54),(.04*nh,1.),(.29*nh,.58),(nh,.15))],
                FIR)
        # Snow follows the branch shoulder in uneven low drifts, not six solid white cones.
        for j in ((0,3,6) if i%2==0 else (2,5,8)):
            ang=angles[j]
            off=radius*.61*extent[j]
            cx,cy=x+math.cos(ang)*off,y+math.sin(ang)*off
            k.rings([[(cx+math.cos(q)*radius*.44*sc,cy+math.sin(q)*radius*.285*sc,z+nh*dz)
                      for q in (0,1.26,2.51,3.77,5.03)] for dz,sc in ((.19,1.),(.42,.54))],SNOW)


def shore():
    k=Kit(1029)
    for x in (-4.65,-2.1,.7,3.7):
        snowbank(k,x,.78,4.1,2.73,k.rng.uniform(.8,1.3))
    # Rim of cracked ice below the shoulder at the lake side; compact
    # 3-metre depth is a module, not a new terrain or road overlay.
    k.rock(0,2.33,0,12.2,2.65,.16,ICE,sides=9,taper=.96)
    for ix in range(10):
        x=-4.8+ix*1.05
        pts=[(x,2.02,.168),(x-.26,2.34,.17),(x+.14,2.63,.167),(x+.06,2.88,.16)]
        for a,b in zip(pts,pts[1:]):
            k.beam(a,b,.037,.022,'b8d6df')
    # A three-strip silver rail with dark posts and a thin snow cap.
    for x in (-4,-1.3,1.3,4):
        k.block(x,-.68,0,.21,.25,1.26,DARK)
    for z in (.87,1.1):
        k.block(0,-.83,z,10.9,.12,.14,METAL)
    k.block(0,-.83,1.253,10.9,.15,.065,SNOW[1])
    post(k,-5.21,-.63)
    post(k,5.24,-.63)
    return k


def fir_bend():
    k=Kit(1139)
    for x,y,h in [(-4.2,.28,6.7),(-.87,1.14,9.),(2.8,1.6,7.5),(4.5,.04,5.2)]:
        fir(k,x,y,h)
    for x,y,w in [(-4.5,-1.2,4.1),(-.1,-1.05,5.4),(4.4,-1.1,3.4)]:
        snowbank(k,x,y,w,2.6,1.19)
    for x in (-4.08,4.12):
        post(k,x,-2.14,1.43)
    k.block(-2.1,-2.33,1.22,3.0,.14,.83,DARK)
    for x in (-3.12,-2.14,-1.18):
        k.chevron(x,-2.406,1.64,.61,.56,AMBER)
    for x in (-3.34,-.92):
        k.block(x,-2.28,0,.12,.14,1.33,METAL)
    return k


def gallery():
    k=Kit(1905)
    # Short retaining canopy bay, open on -Y. Placement stays roadside with
    # all geometry outside the vehicle envelope; not an over-track collider.
    for x in (-5.5,0,5.5):
        k.block(x,-1.82,0,.87,1.22,.38,CONCRETE[0])
        k.beam((x,-1.83,.31),(x,-1.29,4.46),.66,.86,CONCRETE[2])
        for z in (1.05,2.35,3.61):
            k.block(x,-2.25+(z-.3)*.13,z,.72,.085,.11,CONCRETE[1])
    for x in (-4.72,-1.59,1.59,4.72):
        k.block(x,2.09,0,3.12,.46,4.16,CONCRETE[1+(abs(int(x))%2)])
    for x in (-3.2,3.2):
        k.block(x,0,4.06,6.36,5.2,.54,CONCRETE[2])
        k.block(x,-2.594,4.09,6.24,.052,.26,CONCRETE[0])
        k.block(x,-1.96,3.992,3.62,.09,.081,AMBER)
    for x in (-4.86,-1.59,1.89,4.86):
        k.rock(x,.56,4.6,4.1,4.2,.66,SNOW,sides=7,taper=.94)
    for x in (-5.5,-3.2,1.15,4.3):
        k.rock(x,2.46,0,3.2,1.84,.72,SNOW,sides=6)
    return k


def saddle():
    k=Kit(643)
    for x,y,w,h in [(-4.4,.75,5.6,2.1),(-1.8,2.6,7.6,3.5),(2,2.1,6.2,2.65),(4.7,.66,4.4,1.52)]:
        snowbank(k,x,y,w,4.1,h)
    for x in (-4.55,-1.9,1.1,4.4):
        post(k,x,-1.47,1.23)
    for z in (.82,1.04):
        k.block(-1.64,-1.6,z,5.5,.13,.12,METAL)
    k.block(-1.64,-1.6,1.163,5.5,.13,.05,SNOW[0])
    return k


if __name__ == "__main__":
    export([shore(),fir_bend(),gallery(),saddle()], HERE,.74)
