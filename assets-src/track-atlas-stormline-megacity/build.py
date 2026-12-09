"""Rain-dark Stormline façade, flood wall, service-deck pier and substation."""
from math import sin
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"track-atlas-volcanic-crown"))
from mesh_station import Station, save_kit

slate='48545c'
metal='6f828a'
concrete='576878'
tar='333942'
cyan='32cfee'
amber='ffbd52'


def amber_fascia(s,x,y,z,w):
    s.box(x,y,z,w+.25,.20,.32,tar)
    s.box(x,y-.115,z+.055,w,.06,.19,amber)


def grille(s,x,y,z,w,d):
    s.box(x,y,z,w+.14,d+.12,.12,tar)
    for i in range(11):
        xx=x+w*(i/10-.5)
        s.box(xx,y,z+.12,.072,d,.045,metal)
    for sign in (-1,1):
        s.box(x,y+sign*d*.47,z+.13,w+.18,.09,.065,metal)


def build():
    a=Station(0,"Boulevard drainage façade and two-colour signal boxes")
    a.box(0,.35,0,14.8,1.65,.31,concrete)
    a.box(0,.95,.26,14.4,.67,5.7,'3a4754')
    a.box(0,.83,5.86,14.6,1.08,1.35,slate)
    a.box(0,.17,6.20,13.6,.42,.66,'56717e')
    for x in (-5.2,-1.8,1.8,5.2):
        a.box(x,-.11,.39,2.85,.29,5.3,tar)
        a.box(x,-.265,.91,2.27,.17,3.94,'335065')
        for edge in (-1,1):
            a.box(x+edge*.96,-.38,2.22,.11,.072,1.83,cyan)
        a.box(x,-.39,1.38,1.91,.095,.12,'445e72')
        amber_fascia(a,x,-.35,4.69,2.40)
        grille(a,x,-.68,.19,2.34,.62)
    for x in (-6.75,-3.4,0,3.4,6.75):
        a.box(x,.07,.25,.57,.59,5.62,metal)
        a.box(x,.16,5.75,.35,.76,.32,tar)
    for x in (-5.6,5.6):
        a.box(x,-1.28,0,.31,.36,.26,concrete)
        a.box(x,-1.28,.24,.15,.17,2.91,'455564')
        a.box(x,-1.37,2.62,.41,.34,.58,tar)
        a.box(x,-1.57,2.74,.19,.09,.15,amber)
        a.box(x,-1.58,2.98,.16,.08,.10,cyan)

    b=Station(1,"Flood-channel ribbed retaining wall with drain and flood markers")
    for i in range(5):
        x=(i-2.5)*2.58
        pts=[(x+u,y,z) for u in (-1.24,1.24)
             for y,z in [(-1.1,0),(1.76,0),(1.76,3.26),(1.22,3.66),(-.01,3.66)]]
        b.part(pts,[(4,3,2,1,0),(5,6,7,8,9),(0,1,6,5),(1,2,7,6),
                    (2,3,8,7),(3,4,9,8),(4,0,5,9)],concrete if i%2 else slate)
        b.box(x+.99,.58,.22,.23,1.83,3.42,metal)
        b.box(x,-.13,3.57,2.48,1.55,.22,'475861')
        amber_fascia(b,x,-.28,3.23,1.55)
        grille(b,x,-1.23,.03,2.20,.54)
        b.box(x,.32,.26,1.36,.82,.11,'26323f')
    for x in (-6.5,-3.25,0,3.25,6.5):
        b.box(x,-.42,3.79,.19,.19,1.02,'6b7b83')
    for z in (4.26,4.7):
        b.box(0,-.42,z,15.25,.095,.11,'5a6772')

    c=Station(2,"Segmented service-deck and rainy maintenance canopy")
    for x in (-6,-2,2,6):
        c.box(x,.12,0,1.44,1.75,.40,concrete)
        c.box(x,.36,.41,.72,1.18,5.95,'465667')
        c.box(x,-.29,1.12,.39,.17,4.45,'708390')
        c.box(x,-.40,4.31,.24,.087,.93,cyan)
        c.box(x,.30,5.48,1.9,2.66,.53,'46535e')
        c.beam((x,0,2.33),(x+.94,-.28,4.26),.19,.46,'755f4e')
        c.box(x,1.79,6.01,2.17,3.24,.61,'475564')
        c.box(x,-1.32,4.12,2.37,.04,.18,'7b858a')
    c.box(0,.7,5.77,15.35,3.10,.49,'788490')
    c.box(0,-.84,5.72,15.43,.42,.62,slate)
    c.box(0,.09,3.82,15.12,2.55,.30,'4b5c72')
    for x in (-5,-2.5,0,2.5,5):
        c.box(x,-1.151,5.89,1.81,.08,.17,cyan)
        amber_fascia(c,x,-1.2,3.88,1.48)
    c.box(0,-.89,6.28,15.48,.3,.18,'898c92')

    d=Station(3,"Substation guard fence, insulator racks and transformer cooling ribs")
    d.box(0,.87,0,14.82,2.28,.37,concrete)
    d.box(0,1.07,.37,9.29,1.74,1.68,tar)
    for x in (-5,-2.5,0,2.5,5):
        d.box(x,1.76,0,.54,.77,.49,concrete)
        d.box(x,1.76,.48,.23,.25,6.03,'687b86')
        d.box(x,1.76,5.11,.71,.89,.30,metal)
        for j in range(5):
            z=5.48+j*.19
            d.pipe((x,1.76,z),(x,1.76,z+.11),.30-j*.026,10,'88969c')
        d.box(x,1.76,6.45,.13,.16,.47,'b0b9be')
        if x < 5:
            d.beam((x,1.76,5.30),(x+2.5,1.76,5.30),.29,.28,slate)
            d.beam((x,1.76,3.94),(x+2.5,1.76,5.22),.11,.11,'6d8087')
    for i in range(23):
        x=(i-11)*.33
        d.box(x,.14,.45,.105,.32,1.36,'78898a')
    for x in (-6.7,-4.45,-2.23,0,2.23,4.45,6.7):
        d.box(x,-.65,0,.32,.31,.33,'6e7479')
        d.box(x,-.65,.3,.15,.17,2.22,metal)
        d.box(x,-.65,2.55,.25,.27,.11,'8a9597')
    for x in (-5.55,-3.36,-1.12,1.12,3.36,5.55):
        d.box(x,-.64,.58,2.16,.14,.13,metal)
        d.box(x,-.64,2.26,2.16,.14,.13,metal)
        for i in range(5):
            base=x+(.44*i-.88)
            end_x=base+.98*sin(1+i)
            d.beam((base,-.645,.67),(end_x,-.645,2.23),.038,.047,'667d87')
        amber_fascia(d,x,-.61,.25,1.2)
    return [a,b,c,d]


save_kit(__file__,build(),.51,.28)
