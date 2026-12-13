"""Alpine Rail Pass: granite retaining work, rack railway, snow fence and ridge parapet."""
from mesh import shade
GRANITE=(.46,.43,.39); MORTAR=(.25,.26,.257); BOULDER=(.38,.39,.37)
SNOW=(.82,.87,.88); DARK=(.19,.183,.165); STEEL=(.37,.38,.37)
TIMBER=(.40,.33,.26); AMBER=(.99,.57,.21); RED=(.72,.18,.14)


def retaining(k):
    k.box(0,.18,0,13.5,1.42,.36,BOULDER)
    k.masonry(.31,.36,13,3.73,MORTAR,GRANITE,(1.18,.53),1.11)
    for i in range(13):
        x=(i-6)*.99
        k.box(x,.28,4.08, .965,1.44,.22,shade(BOULDER,i))
    for i,x in enumerate((-5.1,-3.6,-.8,1.2,4,5.8)):
        k.box(x,-.34,.19,.6+.085*(i%4),.69,.13,shade(SNOW,i))
    for x in (-5.9,5.9):
        k.box(x,-.91,.12,.28,.24,1.03,SNOW)
        k.box(x,-1.04,.9,.14,.026,.18,RED)


def portal(k):
    for x in (-5.06,5.06):
        k.box(x,0,0,2.87,3.68,.38,BOULDER)
        for j in range(7):
            for i in range(3):
                k.box(x+(i-1)*.92,0,.37+j*.48,.893,3.56,.457,shade(GRANITE,i+9*j))
    k.arch(0,0,2.65,3.6,2.58,.68,3.58,GRANITE)
    k.box(0,.02,5.42,12.95,3.85,.48,BOULDER)
    for i in range(7):
        k.box((i-3)*1.71,.13,5.9,1.55,3.4,.15+.055*(i%3),shade(SNOW,i))
    for x in (-4.15,4.15):
        k.box(x,-1.83,2.8,.29,.12,.22,DARK)
        k.box(x,-1.90,2.853,.16,.039,.115,AMBER,glow=True)
    for j in range(9):
        k.box(.0,-2.7+.64*j,.02,2.7,.19,.13,shade(TIMBER,j))
        k.box(.0,-2.7+.64*j,.205,.25,.17,.115,STEEL)
    for x in (-.95,.95):
        k.box(x,0,.14,.11,5.85,.13,STEEL)
        k.box(x,0,.247,.173,5.85,.052,GRANITE)
    k.box(0,0,.13,.18,5.83,.09,STEEL)


def fence(k):
    for i in range(5):
        x=(i-2)*2.66
        k.box(x,.18,0,.48,.67,.44,BOULDER)
        k.beam((x,0,.36),(x+.29,0,2.64),.17,.20,TIMBER)
        k.box(x,.59,0,.58,.79,.25,shade(SNOW,i))
    for j in range(6):
        k.box(0,-.101,.66+j*.34,12.2,.19,.198,shade(TIMBER,j))
    for x in (-4,-1.37,1.29,3.95):
        k.beam((x,0,.4),(x+1.03,0,2.44),.095,.075,STEEL)
        k.box(x,-.19,1.29,.07,.08,.07,BOULDER)


def parapet(k):
    k.box(0,0,0,13.5,1.45,.192,BOULDER)
    for i in range(11):
        x=(-5+i)*1.22
        for j in range(3):
            k.box(x,.10,.17+j*.31,1.183,1.02-.11*j,.29,shade(GRANITE,i+j*11))
        k.box(x,.10,1.073,1.192,1.11,.135,shade(BOULDER,i))
    for i,x in enumerate((-5.9,-3.6,-1.4,2.1,3.6,5.85)):
        k.box(x,-.48,.162,.94,.54,.14,shade(SNOW,i))
    for x in (-4.25,1.25,5.8):
        k.box(x,-.49,.19,.12,.19,1.05,SNOW)
        k.box(x,-.594,1.03,.084,.025,.146,RED)


PANELS=[('Uphill hairpin granite retaining wall',retaining),('Granite portal with side rack and portal lamps',portal),
        ('Alpine avalanche slope snow-fence and anchors',fence),('Ridge descent snow-lined stone parapet',parapet)]
EMISSION=(1,.47,.14)
