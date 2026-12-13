#!/usr/bin/env python3
"""Draw original, wheelbase-normalized 2D authoring guides; writes editable SVG."""
from html import escape
import json, math, re
from pathlib import Path

HERE=Path(__file__).resolve().parent
M=json.loads((HERE/'form-stations.json').read_text())
R=M['sections']
INK='#283d50'; SOFT='#607487'; BLUE='#007c91'; PALE='#eaf5f7'; WHITE='#fcfdfe'; FG='#64798d'
class Plate:
    def __init__(self, h, title, below):
        self.h=h
        self.p=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 {h}" width="1600" height="{h}" role="img"><title>{escape(title)}</title><desc>{escape(below)}</desc><defs><pattern id="g" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 H 0 V 24" fill="none" stroke="#e8edf0" stroke-width="1"/></pattern></defs><rect width="1600" height="{h}" fill="{WHITE}"/><rect x="28" y="105" width="1544" height="{h-146}" rx="8" fill="url(#g)" stroke="#cfdae3"/>']
        self.text(55,53,title,33,INK,'700')
        self.text(56,83,below,17,SOFT)
    def text(self,x,y,text,size=18,color=INK,weight='400',anchor='start'):
        self.p.append(f'<text x="{x}" y="{y}" fill="{color}" font-family="DejaVu Sans, sans-serif" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{escape(str(text))}</text>')
    def path(self,d,stroke=INK,width=2,fill='none',dash=''):
        self.p.append(f'<path d="{d}" stroke="{stroke}" stroke-width="{width}" fill="{fill}" stroke-linejoin="round" stroke-linecap="round"'+(f' stroke-dasharray="{dash}"' if dash else '')+'/>')
    def line(self,x,y,X,Y,color=BLUE,w=1.8,dash=''):
        self.path(f'M{x:.2f} {y:.2f} L{X:.2f} {Y:.2f}',color,w,dash=dash)
    def circle(self,x,y,r,fill,stroke=INK):
        self.p.append(f'<circle cx="{x:.3f}" cy="{y:.3f}" r="{r:.3f}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
    def write(self,name):
        (HERE/name).write_text('\n'.join(self.p+['</svg>','']),encoding='utf8')

def spline(points):
    # Clamped tangents prevent an inferred plan station from overshooting its local envelopes.
    d=f'M{points[0][0]} {points[0][1]}'
    for i,(p,q) in enumerate(zip(points,points[1:])):
        a=points[max(i-1,0)]; b=points[min(i+2,len(points)-1)]
        lo=min(p[1],q[1]); hi=max(p[1],q[1]); c=lambda y:max(lo,min(hi,y))
        d+=f' C{p[0]+(q[0]-a[0])/6:.2f} {c(p[1]+(q[1]-a[1])/6):.2f} {q[0]-(b[0]-p[0])/6:.2f} {c(q[1]-(b[1]-p[1])/6):.2f} {q[0]:.2f} {q[1]:.2f}'
    return d

X=lambda u:370+u*790
Y=lambda h:465-h*790
def photo_path(d):
    args=re.findall(r'[A-Z]|\d+(?:\.\d+)?',d); axis=0; out=[]
    for a in args:
        if a.isalpha(): out.append(a); axis=0
        else:
            z=float(a)
            out.append(f'{(X((z-200)/302) if axis==0 else Y((297-z)/302)):.2f}')
            axis=1-axis
    return ' '.join(out)

p=Plate(1240,'TIANHANG R2 / PHOTO-REGISTERED FORM MAP','Side: reference 14 trace   ·   Plan: inferred from 07 / 11   ·   Unscaled, wheelbase = 1.000')
p.text(54,137,'01   LEFT SIDE / PHOTO TRACE',20,INK,'700')
p.text(54,533,'02   TOP PLAN / INFERRED WIDTHS',20,INK,'700')
for code,n,u,*_ in R:
    x=X(u);p.line(x,157,x,1149,BLUE,1.5,'9 7');p.text(x,151,code,20,BLUE,'700','middle');p.text(x,1178,code,20,BLUE,'700','middle')
p.line(70,465,1530,465,INK,1.2);p.text(72,492,'GROUND / h = 0',15,SOFT)
p.path(photo_path(M['side_path_px']),INK,3.5,'#e7eef1')
p.path(photo_path(M['side_rocker_px']),INK,2,'#344650')
p.path(photo_path(M['side_glass_px']),INK,2.4,'#577487')
p.path(photo_path('M 263 224 L 270 266 M 405 184 L 372 266 M 239 227 L 259 225 M 548 238 L 564 231'),INK,1.6)
for j,(hx,hy) in enumerate((M['photo_landmarks_px'][k] for k in ('front_hub','rear_hub'))):
    cx,cy=X((hx-200)/302),Y((297-hy)/302)
    for rr,f in ((100,'#243341'),(81,'#e1e8ed'),(14,'#293d50')):p.circle(cx,cy,rr,f)
    for ch in range(6):
        a=.43+ch*math.pi/3
        p.line(cx+17*math.cos(a),cy+17*math.sin(a),cx+77*math.cos(a),cy+77*math.sin(a),INK,9)
    p.circle(cx,cy,3,'#19a5ba',BLUE)
    p.text(cx,492,'FRONT AXLE / 0.000' if j==0 else 'REAR AXLE / 1.000',15,SOFT,'700','middle')
outer=[(-.272,.267)]+[(x[2],x[6]) for x in R]+[(1.229,.321)]
def mirror(rows, ctr=840):
    q=[(X(u),ctr-w*790) for u,w in rows]; nq=[(X(u),ctr+w*790) for u,w in rows[::-1]]
    return spline(q)+' L'+spline(nq)[1:]+' Z'
p.path(mirror(outer),BLUE,2.9,'#eff6f8')
p.path(mirror([(.07,.139),(.235,.268),(.52,.270),(.78,.250),(1,.221),(1.105,.093)]),INK,2.2,'#708797')
p.path(mirror([(-.23,.235),(-.03,.264),(.14,.175)]),BLUE,1.2,'none','7 6')
p.path(mirror([(1.10,.288),(1.222,.309)]),INK,1.8)
p.line(100,840,1500,840,BLUE,1.6,'12 7')
for code,n,u,*_ in R:
    p.line(X(u),552,X(u),1149,BLUE,1.2,'6 8')
p.text(56,1203,'Use side profile for proportions; cross-check all widths with approved front/rear photographs before changing the game rig.',16,SOFT)
p.write('03-wheelbase-form-map.svg')

p=Plate(1120,'TIANHANG R2 / EXTERIOR SURFACE SECTIONS','A–F read nose to tail; viewed from the front. Surface envelopes only. No structural or OEM dimensions.')
for k,(code,n,u,hs,hc,hmin,ws,wcb,wr,wl) in enumerate(R):
    x=288+(k%3)*510; y=497+(k//3)*479; s=505
    coord=lambda w,h:f'{x+w*s:.2f} {y-h*s:.2f}'
    p.text(x-216,y-346,f'{code}   {n.upper()}',21,INK,'700')
    p.text(x-216,y-320,f'u = {u:+.3f} wheelbases   /   INFERRED',15,SOFT)
    p.line(x-228,y,x+228,y,SOFT,1.0);p.line(x,y-282,x,y+21,BLUE,1.4,'8 7')
    out=f'M{coord(-wl,hmin)} L{coord(-ws*.97,hmin+.042)} Q{coord(-ws*1.025,(hmin+hs)/2)} {coord(-ws,hs)}'
    if wcb:
        hm=min(hs+.014,hc-.003)
        out+=f' L{coord(-wcb,hm)} Q{coord(-wr*1.16,hc-.007)} {coord(-wr,hc-.003)} Q{coord(0,hc+.003)} {coord(wr,hc-.003)} Q{coord(wr*1.16,hc-.007)} {coord(wcb,hm)} L{coord(ws,hs)}'
        p.path(f'M{coord(-wcb,hm)} Q{coord(-wr*1.16,hc-.007)} {coord(-wr,hc-.003)} Q{coord(0,hc+.003)} {coord(wr,hc-.003)} Q{coord(wr*1.16,hc-.007)} {coord(wcb,hm)} Z','none',0,'#a9c3cf')
    else:
        edge=ws*.79
        out+=f' Q{coord(-edge,hs+.008)} {coord(-edge,hc-.005)} Q{coord(0,hc+.008)} {coord(edge,hc-.005)} Q{coord(edge,hs+.008)} {coord(ws,hs)}'
    out+=f' Q{coord(ws*1.025,(hmin+hs)/2)} {coord(ws*.97,hmin+.042)} L{coord(wl,hmin)}'
    p.path(out,INK,3.2)
    p.path(f'M{coord(-wl,hmin)} Q{coord(0,hmin-.016)} {coord(wl,hmin)}',BLUE,2,dash='6 6')
    p.line(x-ws*s,y-25,x+ws*s,y-25,BLUE,1.1,'5 4')
    p.text(x,y+28,f'Nominal width  {2*ws:.3f}  /  est. height  {hc:.3f}',15,SOFT,'400','middle')
p.line(55,544,1545,544,SOFT,1)
p.text(56,1057,'Solid line = inferred visible envelope   /   Pale blue = glazing transition guide   /   Dashed blue = inferred underside or datum',16,SOFT)
p.write('04-transverse-sections-A-F.svg')

p=Plate(930,'TIANHANG R2 / LONGITUDINAL CUTS','Side silhouette registered to 14. Center plane and off-center shoulder sections synthesized; not a mechanical cutaway.')
p.text(54,142,'G   CENTER PLANE / w = 0',21,INK,'700')
p.text(54,480,'H   SHOULDER PLANE / w = +0.270',21,INK,'700')
for c,n,u,*_ in R:
    p.line(X(u),159,X(u),785,BLUE,1.4,'6 8')
    p.text(X(u),816,c,18,BLUE,'700','middle')
for off,plane in ((0,0),(330,.270)):
    yy=lambda h:405+off-h*565
    p.line(70,yy(0),1530,yy(0),SOFT,1.0)
    top=[]
    inner=[]
    for c,n,u,hs,hc,hm,ws,wcb,wr,wl in R:
        z=hc if plane==0 else hs+(hc-hs)*max(0,1-plane/max(wcb,.001))
        top.append((X(u),yy(z))); inner.append((X(u),yy(hm)))
        p.circle(X(u),yy(z),4.2,'#d8e9ef',BLUE)
    p.path(spline(top),INK,3.2)
    p.path(spline(inner),BLUE,2.1,dash='6 5')
    p.line(X(0),yy(0)-7,X(0),yy(0)+7,INK,2.2)
    p.line(X(1),yy(0)-7,X(1),yy(0)+7,INK,2.2)
p.text(55,865,'Compare C/D/E to verify that the hood rises into the glass, the roof peaks once, and the shoulder continues toward the tail.',16,SOFT)
p.write('05-longitudinal-sections-G-H.svg')

# Data-level invariants keep the guides useful if edited independently of the PNGs.
assert len(R)==6 and [r[0] for r in R]==list('ABCDEF')
assert R[1][2]==0 and R[4][2]==1 and all(a[2]<b[2] for a,b in zip(R,R[1:]))
for c,n,u,hs,hc,hm,ws,wcb,wr,wl in R:
    assert 0<hm<min(hc,hs)<.45 and 0<=wr<=wcb<ws and 0<wl<ws
