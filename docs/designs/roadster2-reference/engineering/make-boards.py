"""Label the three Roadster Blender review renders. Diagram overlays are qualitative."""
from math import atan2, cos, sin
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

inp, out = map(Path, sys.argv[1:3])
N = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
LATIN = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
W = 1600
C = {"bg":"#0b1320", "panel":"#162333", "ink":"#edf6ff", "soft":"#acc1d3",
     "cyan":"#6ce6f6", "gold":"#ffc895", "line":"#30465e"}
def font(size, latin=False):
    return ImageFont.truetype(LATIN if latin else N, size)

def label(draw, at, text, size=26, color="ink", latin=False):
    draw.text(at, text, font=font(size, latin), fill=C.get(color,color), anchor="lt")

def arrow(draw, start, end, ink, width=5):
    draw.line((start, end), fill=ink, width=width)
    a = atan2(end[1]-start[1],end[0]-start[0])
    draw.polygon([end,*[(end[0]-18*cos(a+d),end[1]-18*sin(a+d)) for d in (-.52,.52)]],fill=ink)

def banner(subtitle, title, h):
    art=Image.new("RGB",(W,h),C["bg"])
    d=ImageDraw.Draw(art)
    label(d,(54,42),subtitle,22,"cyan",True)
    label(d,(54,86),title,58)
    return art,d

def photo(art, name, xy, width):
    im=Image.open(inp/f"{name}.png").convert("RGB")
    h=round(im.height*width/im.width)
    art.paste(im.resize((width,h),Image.Resampling.LANCZOS),xy)
    return h

def caption(draw, x, y, title, body, hue="cyan"):
    label(draw,(x,y),title,29,hue)
    for i,line in enumerate(body):
        label(draw,(x,y+46+i*38),line,24,"soft")

art,d=banner("TIANHANG R2   /   CONCEPT STUDY 01","貼地抽吸｜不靠車速也能生效",1040)
x,y=54,195
photo(art,"road-profile",(x,y),1492)
# Visual callouts sit outside the body; cyan hatch indicates the conceptual underfloor pressure zone.
d.rounded_rectangle((525,743,1090,790),radius=18,fill="#184652",outline=C["cyan"],width=2)
for q in (626,784,943):
    arrow(d,(q,665),(q,755),C["cyan"],5)
label(d,(574,803),"LOW PRESSURE UNDER THE FLOOR",21,"cyan",True)
d.rectangle((0,870,W,1040),fill=C["bg"])
caption(d,55,900,"概念原理",["壓力差 × 有效密封面積 ≈ 向下作用力。"])
caption(d,840,900,"遊戲判讀",["以相對路面的高度漸淡；離地後移除提示。"])
label(d,(54,996),"Blender 遊戲車殼重建渲染；箭頭是示意，不代表內部配置或實車數據。",19,"soft")
art.save(out/"01-underbody-suction.jpg",quality=91,optimize=True)

art,d=banner("TIANHANG R2   /   CONCEPT STUDY 02","主動尾翼與冷氣體推進",920)
for name,x,title in [("rear-stowed",54,"A   道路態：尾翼收合"),("rear-raised",815,"B   尾翼升起：展示姿態")]:
    label(d,(x,192),title,30)
    photo(art,name,(x,246),730)
    d.rectangle((x,246,x+729,634),outline=C["line"],width=2)
# Separate schematic, not an exhaust built into the renderer or a tail seam.
d.rounded_rectangle((54,673,1545,834),radius=16,fill=C["panel"])
label(d,(82,694),"推進示意／氣體向後噴出，車輛受到向前作用",30)
arrow(d,(432,781),(89,781),C["cyan"])
arrow(d,(843,781),(1188,781),C["gold"])
label(d,(462,763),"車輛向前",26,"cyan")
label(d,(1220,763),"氣體向後",26,"gold")
label(d,(54,872),"保留單道薄紅尾燈、牌照區、四個上排短開口與獨立下風道。未畫內部硬體。",22,"soft")
art.save(out/"02-active-aero-cold-gas.jpg",quality=91,optimize=True)
