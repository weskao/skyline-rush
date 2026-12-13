"""Volcanic Crown basalt, vent, lava overlook, and caldera modules."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mesh_station import Station, save_kit

rock = ('292429','393034','4e3b37','262326','59433a','322a2a')
dark = '302a30'
rail = '7a625b'
ember = ('ec5921','ff851f','ffbc45','f54917','f9a02e')


def basalt_unit(station, rng, x, y, height, width):
    station.prism(x,y,0,width,width*.76,height,6,rock,
                  (rng.uniform(-.6,.55),rng.uniform(-.3,.4)),rng.uniform(.70,.97),rng.random())
    station.prism(x+.12,y-.16,height*.42,width*1.04,width*.82,.23,6,
                  ('242227','382c2a','6d4736'),taper=.92,theta=.1)


def debris(station, rng, n, x_mid=0, depth=2.7):
    for _ in range(n):
        width=rng.uniform(.18,.79)
        station.prism(x_mid+rng.uniform(-6.8,6.8),rng.uniform(-depth,depth),0,
                      width,width*rng.uniform(.5,1),rng.uniform(.2,1.15),5,
                      rock, (rng.uniform(-.32,.32),rng.uniform(-.22,.22)),.60,rng.random())


def crash_rail(station, y, span, glow):
    for i in range(7):
        x=span*(i/6-.5)
        station.box(x,y,0,.54,.76,.28,dark)
        station.box(x,y,.24,.29,.34,1.07,'564448')
    for i in range(6):
        x=span*((i+.5)/6-.5)
        station.box(x,y,1.11,span/6-.12,.22,.23,rail)
        station.box(x,y-.12,.94,span/6-.25,.095,.13,glow)
        station.box(x,y-.105,.32,span/6-.12,.24,.20,'453438')


def build():
    r=Random(87177)
    a=Station(0,"Fractured columnar basalt and cold debris")
    for row in range(3):
        for i in range(9):
            x=(i-4)*1.75+r.uniform(-.45,.45)
            y=row*1.36+r.uniform(-.26,.26)
            h=r.uniform(1.3,4.5)+(2-row)*.5+max(0,2-abs(i-2))*.7
            basalt_unit(a,r,x,y,h,r.uniform(.8,1.15))
    debris(a,r,22)

    b=Station(1,"Steam-gallery buttresses and split iron vent manifold")
    for i,x in enumerate((-5.9,-2,2,5.9)):
        b.box(x,0,0,1.45,2.3,.45,rock[i])
        b.beam((x,0,.4),(x+.48,.63,5.15),.79,1.26,'524044')
        b.box(x,-.72,.82,.53,.24,.16,'ff9e39')
        for z in (.35,4.06):
            b.box(x+.17,.40,z,.94,1.17,.28,'756061')
    b.box(0,.75,5.07,13.65,1.45,.56,'374047')
    b.box(0,.71,5.63,13.65,.23,.14,'6d5149')
    b.pipe((-6.3,-.48,4.25),(6.4,-.48,4.25),.38,10,'64534c')
    for x in (-5.9,-2,2,5.9):
        b.pipe((x-.14,-.48,4.25),(x+.14,-.48,4.25),.48,10,'98816b')
        b.pipe((x,-.49,4.25),(x,-.49,2.7),.19,9,'50474a')
        b.pipe((x,-.49,2.8),(x,-1.34,2.8),.19,9,'6a5954')
        b.pipe((x,-1.22,2.8),(x,-1.40,2.8),.23,9,'41373a')
        b.box(x,-1.39,2.71,.21,.045,.16,'d56928')
    debris(b,r,11,depth=2.0)

    c=Station(2,"Lava runnel basalt berm and hazard rail")
    for i in range(11):
        x=(i-5)*1.32
        for j in (-1,1):
            center=j*(1.0+.48*cos(i*.76))
            c.prism(x,center,0,.92,.58,r.uniform(.52,1.76),5,rock,lean=(.18,-j*.12),
                    taper=r.uniform(.58,.87),theta=.65*r.random())
        c.box(x,0,.066,1.28,.84+cos(i*.7)*.58,.07,ember[i%len(ember)],turn=sin(i)*.30)
        c.box(x,.02,.147,1.11,.09+abs(sin(i))*.21,.022,ember[(i+2)%len(ember)],turn=sin(i)*.51)
        c.box(x+.01,-.15,.177,.42,.16,.028,'4a302b',turn=cos(i)*.65)
    crash_rail(c,-2.31,16.2,'ffaa36')
    debris(c,r,17,depth=1.6)

    d=Station(3,"Caldera descent segmented wall and far molten terraces")
    for i in range(12):
        a1=tau*i/12
        x,y=7.55*cos(a1),3.92*sin(a1)
        d.prism(x,y,0,1.75,1.21,r.uniform(.82,3.30)+(1 if y>1 else 0),6,rock,
                (.27*cos(a1),.27*sin(a1)),.81,a1+.28)
    for i in range(9):
        a1=tau*i/9
        x,y=4.52*cos(a1),2.17*sin(a1)
        d.prism(x,y,0,1.85,1.16,.20,5,(ember[2],ember[i%5]),taper=.82,theta=a1)
        d.prism(.7*x,.7*y,.12,.56,.40,r.uniform(.11,.48),5,rock,taper=.92,theta=a1)
    d.prism(0,0,0,3.7,2.25,.14,10,('ed4b16','fe741f','ffba43'))
    for i in range(6):
        x=(i-2.5)*2.39
        y=-4.99+.12*abs(i-2.5)
        d.box(x,y,0,2.29,.78,.76,'4c4246',turn=(i-2.5)*-.06)
        d.box(x,y,.75,2.34,.84,.18,'766159',turn=(i-2.5)*-.06)
        d.box(x-.3,y-.412,.24,.95,.07,.14,ember[i%5],turn=(i-2.5)*-.06)
    return [a,b,c,d]


save_kit(__file__,build(),.85,.07)
