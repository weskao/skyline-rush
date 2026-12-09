"""Ice crystal sentinels, frozen cascade, hairpin edge and basin ridge."""
from math import sin, cos
from pathlib import Path
from random import Random
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/"track-atlas-volcanic-crown"))
from mesh_station import Station, save_kit

ice=('60b7c9','9ae3ee','4e99b4','96d5e7','3b8aac','c1eff5','5297b1')
snow=('d7eff1','eff9fc','afbcca','c6e4ed','8fb0c3')
stone=('566e83','405364','7591a4','627887','456677')


def spire(s, x, y, base, radius, height, angle, lean, bands=ice):
    from math import cos,sin,tau
    ring=[(cos(angle+j*tau/6),sin(angle+j*tau/6)) for j in range(6)]
    points=[]
    for f,z in [(1,0),(.83,height*.64),(.51,height*.84)]:
        points += [(x+u*radius*f+lean[0]*(z/height), y+v*radius*f+lean[1]*(z/height), base+z)
                   for u,v in ring]
    points.append((x+lean[0],y+lean[1],base+height))
    faces=[(5,4,3,2,1,0)]
    colors=['547f97']
    for r in (0,6):
        for i in range(6):
            j=(i+1)%6
            faces += [(r+i,r+j,r+j+6),(r+i,r+j+6,r+i+6)]
            colors += [bands[(i+r)%len(bands)],bands[(i+r+1)%len(bands)]]
    for i in range(6):
        faces += [(12+i,12+(i+1)%6,18)]
        colors += [bands[(i+2)%len(bands)]]
    s.part(points,faces,colors)


def snow_rocks(s,r,n,depth,scale=1):
    for i in range(n):
        x=r.uniform(-6.9,6.9)
        y=r.uniform(-depth,depth)
        w=r.uniform(.22,1.02)*scale
        s.prism(x,y,0,w,w*.73,w*r.uniform(.6,1.24),5,stone,taper=.62,theta=r.random())
        s.prism(x+.08,y+.13,w*.57,w*.9,w*.63,w*.19,5,snow,taper=.81,theta=r.random())


def lamp(s,x,y):
    s.box(x,y,0,.62,.62,.19,'526677')
    s.box(x,y,.18,.38,.38,.86,'3d5367')
    s.box(x,y,1.02,.47,.47,.57,'94eff3')
    s.box(x,y,1.56,.52,.52,.11,'5c879a')


def build():
    r=Random(74918)
    a=Station(0,"Glacial crystal sentinels with snow caps and slate talus")
    a.prism(0,.35,0,7.65,3.9,1.20,11,stone,(.15,.2),.92)
    a.prism(.06,.33,.79,6.97,3.73,.48,11,snow,(.26,.29),.84)
    for x,y,w,h,ang in [(-5.2,-.20,.94,3.6,.32),(-4,1.2,1.1,5.1,.37),
            (-2.5,.83,1.32,7.8,.2),(-.8,.94,1.62,10.48,.38),(.78,1.33,1.33,8.49,.67),
            (1.56,-.48,.94,5.12,.72),(3.31,.4,1.32,6.74,.53),(5,1.20,1.12,4.17,.7),
            (5.8,-1.6,.79,2.7,.3),(-4.4,-1.9,.91,2.9,.7),(-1.2,-2.1,.84,3.16,.7),
            (2.7,-1.65,.80,4.20,.5)]:
        spire(a,x,y,.75,w,h,ang,(x*.23,(y+.5)*.43))
    snow_rocks(a,r,14,3.37)
    lamp(a,-4.2,-4.53)
    lamp(a,4.8,-4.33)

    b=Station(1,"Layered frozen cascade with ribbed ice, icicles and snow berm")
    for j in range(13):
        x=(j-6)*1.02
        z=6.24+1.68*cos(x*.43)+r.uniform(-.5,.8)
        b.prism(x,1.31+.12*sin(j),0,.78,.97,z,5,stone,(.26,.27),.83,.2)
        k=r.uniform(.19,.46)
        b.prism(x+.15,.39,0,k,k*.77,z*.88,5,ice,(-.18,.30),.65,.45)
        spire(b,x-.21,.05,.12,k*1.13,z*.65,.74,(-.22,.38))
        for q in range(2 if j%3==0 else 1):
            sx=x+(q-.5)*.44
            top=z-r.uniform(.15,1.3)
            b.pipe((sx,-.11,top-r.uniform(1.29,2.70)),(sx,.17,top),.14+q*.055,6,ice[(j+q)%7])
        b.prism(x,.20,0,.79,1.28,.5,5,snow,taper=.88,theta=.55)
    snow_rocks(b,r,10,2.25)
    lamp(b,-5.57,-2.05)
    lamp(b,5.20,-2.06)

    c=Station(2,"Hairpin retaining blocks, blue crevasse pieces, and road-edge reflectors")
    for j in range(9):
        x=(j-4)*1.65
        y=-2.21+x*x*.020
        c.box(x,y,0,1.56,1.05,.68,stone[j%5],turn=-x*.035)
        c.box(x,y,.64,1.57,1.15,.24,snow[j%5],turn=-x*.035)
        c.box(x,y-.55,.21,.39,.039,.13,'a4d8ec',turn=-x*.035)
        c.prism(x,y+2.44,0,1.36,1.27,1.62+r.random()*2.9,7,ice,
                (r.uniform(-.58,.58),.44),r.uniform(.7,.93),r.random())
        c.prism(x-.32,y+1.67,0,1.2,.8,.55,5,snow,(.13,.18),.86,.7)
        if j%2==0:lamp(c,x,y-.14)
    snow_rocks(c,r,17,1.7,.8)

    d=Station(3,"Finish-basin glacial seracs and partially snowbound road locators")
    for j in range(12):
        x=(j-5.5)*1.25
        h=2.23+abs(x)*.35+r.uniform(-.46,1.06)
        d.prism(x,.83+.11*x*x,0,1.21,2.11,h,6,ice,(r.uniform(-.54,.54),.36),.60,.33)
        d.prism(x+.06,1.12+.11*x*x,h*.78,1.03,1.56,h*.20,6,snow,(0,.22),.78,.65)
        if j%3==0:
            spire(d,x+.35,-.43,.1,.64,2.08+r.random()*1.2,1.05,(x*.13,-.2))
    for j in range(8):
        x=(j-3.5)*2.0
        d.box(x,-2.68+.026*x*x,0,1.9,.91,.29,stone[j%5],turn=x*.052)
        d.box(x,-2.69+.026*x*x,.28,1.94,.96,.19,snow[j%5],turn=x*.052)
        if j%2==0:lamp(d,x,-2.56+.026*x*x)
    snow_rocks(d,r,16,1.87)
    return [a,b,c,d]


save_kit(__file__,build(),.42,.05)
