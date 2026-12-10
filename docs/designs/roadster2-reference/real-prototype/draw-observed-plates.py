#!/usr/bin/env python3
"""Construct editable exterior line art from manually registered photo landmarks.

No photo bytes, inferred CAD, downloaded assets, or third-party libraries.
Observed front/rear camera views are intentionally not forced to orthographic.
"""
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
INK = "#26313c"
PAINT = "url(#paint)"
GLASS = "url(#glass)"
TRIM = "url(#trim)"
RIM = "url(#rim)"
SEA = "#24758a"
DEFS = '''
<defs>
 <linearGradient id="paint" x1="0" x2=".18" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fff"/><stop offset=".47" stop-color="#e7eaf0"/><stop offset="1" stop-color="#a8b0b9"/></linearGradient>
 <linearGradient id="glass" x1=".1" x2=".7" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#70859c"/><stop offset=".5" stop-color="#293948"/><stop offset="1" stop-color="#192632"/></linearGradient>
 <linearGradient id="trim" y1="0" y2="1" x2=".2" gradientUnits="objectBoundingBox"><stop stop-color="#48515b"/><stop offset="1" stop-color="#202931"/></linearGradient>
 <linearGradient id="rim" x1="0" x2="1" y1="0" y2=".8" gradientUnits="objectBoundingBox"><stop stop-color="#f5f7f9"/><stop offset=".4" stop-color="#c7d2dc"/><stop offset="1" stop-color="#697784"/></linearGradient>
</defs>
'''
def path(d, fill="none", stroke=INK, w=2.25):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def text(x,y,s,size=20,weight=400,fill=INK):
    return f'<text x="{x}" y="{y}" fill="{fill}" font-family="DejaVu Sans,sans-serif" font-size="{size}" font-weight="{weight}">{escape(s)}</text>'
def ellipse(cx,cy,rx,ry,fill,stroke=INK,w=2):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'
def wheel(cx,cy,rx,ry,tilt):
    o=[f'<g transform="translate({cx} {cy}) rotate({tilt}) scale({rx} {ry})">']
    o.append(ellipse(0,0,1,1,"#232c33","#111b22",.027))
    o.append(ellipse(0,0,.83,.85,"#141d24","#485660",.018))
    o.append(ellipse(0,0,.77,.79,RIM,"#788691",.018))
    for i in range(6):
        a=60*i+17
        o.append(f'<g transform="rotate({a})">'+path("M -.072 -.068 L -.147 -.412 L -.078 -.787 L .122 -.79 L .134 -.577 L .102 -.225 L .079 -.081 Z","#19242e","#3d4b55",.022)
                 +path("M -.071 -.124 L -.111 -.405 L -.069 -.745 L -.029 -.737 L -.045 -.403 Z","#5e6c78","#1d2934",.006)
                 +path("M .082 -.21 L .112 -.563 L .062 -.441 L .024 -.207 Z","#344653","#19272f",.007)+'</g>')
    o.append(ellipse(0,0,.144,.145,"#333f46","#c0cbd5",.022))
    o.append(ellipse(0,0,.080,.086,"#283640","#677580",.012))
    return "".join(o)+"</g>"
def locator(x,y,label):
    return ellipse(x,y,10,10,SEA,"#fff",2.3)+text(x-4,y+4,label,12,700,"#fff")
def group(x,y,scale,body):
    return f'<g transform="translate({x} {y}) scale({scale})">{body}</g>'
def plate(name,title,subtitle,content,height=900):
    p=HERE/name
    p.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 {height}" width="1800" height="{height}" role="img"><title>{escape(title)}</title><desc>{escape(subtitle)}</desc>{DEFS}<rect width="1800" height="{height}" fill="#f4f6f8"/>{text(54,66,title,38,700)}{text(56,104,subtitle,18,400,SEA)}{content}</svg>\n',encoding="utf-8")

# Rounded coordinates are authored against a 1,000 px-wide crop of the actual
# MotorTrend frame; paths are independent and editable, not pixels of the source.
front = "".join([
 ellipse(498,449,421,12,"#dfe4e8","none"),
 path("M 94 322 C 106 288 134 244 159 236 C 177 228 194 230 208 230 C 265 200 367 160 413 150 C 510 130 596 145 646 145 C 702 145 742 162 790 195 C 820 214 866 214 896 221 L 898 247 L 900 307 L 895 377 L 879 405 L 845 406 L 823 389 L 627 432 L 602 450 L 559 445 L 538 427 L 107 417 L 95 370 Z",PAINT),
 path("M 208 230 C 274 202 366 164 415 153 C 460 142 510 145 548 149 C 505 163 452 203 397 240 L 235 242 Z",GLASS),
 path("M 637 155 C 686 148 729 165 771 201 C 745 218 714 231 674 236 L 597 228 C 609 208 627 184 637 155 Z",GLASS),
 path("M 656 158 C 672 164 701 183 725 220 M 679 157 C 695 166 718 183 739 216",stroke="#8695a1",w=1.6),
 path("M 94 319 L 378 327 C 476 301 532 278 583 266 C 630 260 704 252 767 238 L 843 220 C 866 218 882 220 896 223 L 899 253 L 884 271 L 847 312 L 657 374 L 620 394 L 400 387 L 383 334 L 94 327 Z","url(#paint)", "#596574",1.65),
 path("M 120 276 L 151 286 L 183 257 M 379 328 L 408 286",stroke="#8c949c",w=1.15),
 path("M 94 322 L 380 329 L 400 385 L 405 423 L 102 419 L 94 373 Z",TRIM),
 path("M 98 326 L 382 333 L 382 337 L 98 331 Z","#e8fdff","#609ca7",1.1),
 path("M 98 395 L 358 405 L 394 417 L 553 415 L 553 426 L 387 427 L 356 417 L 100 411 Z","#39454f"),
 path("M 402 386 L 546 381 L 635 378 C 699 370 788 343 849 314 L 898 310 L 884 382 L 632 430 L 567 442 L 405 424 Z",TRIM),
 wheel(874,326,29,78,8),wheel(596,356,49,94,6),
 path("M 637 277 L 665 267 L 662 279 L 644 284 Z","#202a32"),
 path("M 640 277 L 657 271",stroke="#f7a75e",w=1.65),
 path("M 644 244 L 646 343 L 639 374 M 775 231 L 767 299 L 755 343",stroke="#778795",w=1.5),
])

# Same geometry features registered independently to the 815 px-wide Edmunds
# event photo. The rear photo is very low and is not an elevation template.
rear = "".join([
 ellipse(392,412,322,9,"#dfe4e8","none"),
 path("M 90 380 L 90 334 C 93 313 114 291 143 287 C 196 252 242 230 283 220 C 353 202 419 207 501 213 C 591 220 673 230 734 252 L 733 274 L 718 306 L 717 367 L 696 397 L 622 411 L 470 411 L 446 419 L 372 410 L 134 400 L 112 406 L 93 396 Z",PAINT),
 path("M 153 283 C 218 248 257 231 294 224 C 339 215 372 215 419 217 L 384 230 L 198 286 Z",GLASS),
 path("M 228 279 L 249 240 M 307 255 L 336 220",stroke="#7b8a96",w=1.3),
 path("M 104 371 C 184 369 280 354 365 331 L 489 281 C 537 267 550 255 553 247 L 731 265 L 715 303 L 694 387 L 542 411 L 474 414 L 430 424 L 147 404 L 110 395 Z",TRIM),
 path("M 111 384 L 354 367 L 360 382 L 135 403 L 108 397 Z","#56616b"),
 path("M 553 247 C 617 250 672 261 731 270 L 712 295 L 560 292 L 524 279 Z",PAINT),
 path("M 557 219 C 620 222 682 235 733 253 L 732 267 C 663 249 609 245 555 241 Z","#394049"),
 path("M 558 229 C 631 231 690 244 730 258 L 730 263 C 681 251 616 243 557 235 Z","#e83445","#861d2d",1.45),
 path("M 575 293 L 710 303 L 719 332 L 709 368 L 700 392 L 663 407 L 517 412 L 538 331 Z","#202931"),
 path("M 647 265 L 677 269 L 686 296 L 653 296 Z","#e9edf1","#667582",1.4),
 path("M 551 351 L 572 355 L 584 381 L 583 404 M 604 353 L 619 361 L 626 404 M 666 357 L 676 367 L 676 400",stroke="#485967",w=3.2),
 path("M 458 290 L 495 276 L 520 267",stroke="#ee5160",w=4),
 wheel(121,354,28,49,-8),wheel(429,342,61,79,-9),
 path("M 139 309 L 162 303 L 162 309 L 147 313 Z","#26343b"),
 path("M 272 275 L 271 329 L 265 351 M 498 214 L 502 258 L 512 272",stroke="#9aa5ae",w=1.15),
 *[ellipse(x,309+(x-640)*.08,5.6,8.5,"#34363a","#ad9774",1.65) for x in [641,667,690,713]],
])

a=path("M36 143 H1764 V725 H36 Z","#fff","#dbe2e7",1.7)+path("M900 143 V725",stroke="#dbe2e7",w=1.7)
a+=text(68,191,"01 / FRONT THREE-QUARTER",22,700)+text(943,191,"02 / EVENT REAR THREE-QUARTER",22,700)
a+=text(68,224,"Closed headlamp panels · MotorTrend photo",17,400,SEA)+text(943,224,"Road stance · Edmunds event photo",17,400,SEA)
a+=group(-1,176,.95,front+locator(300,316,"A")+locator(657,282,"B"))
a+=group(848,196,1.1,rear+locator(616,229,"C")+locator(682,318,"D"))
a+=text(78,760,"A  Flush lamp panels and a separate thin daytime blade",16,700)
a+=text(78,794,"B  Small camera blade tucked under the shoulder crease",16,700)
a+=text(899,760,"C  Wing stowed: broad tail with one thin red strip",16,700)
a+=text(899,794,"D  Four short metal-lipped cups set inside the surround",16,700)
a+=text(78,846,"Photo camera views, not orthographic or OEM dimensions. Wheel centers may be used as registration landmarks.",16,400,SEA)
plate("01-road-state-reference.svg","TIANHANG R2 / PHOTOGRAPHED ROAD STATE","October 2026 white Thrust prototype · original contour redraw from two physical views",a,880)

# Purpose-built detail cards keep active components and road-state surfaces apart.
nose = "".join([
 path("M 57 250 C 91 188 168 163 260 143 L 455 145 C 500 160 543 185 576 243 L 542 340 L 93 340 Z",PAINT),
 path("M 177 164 L 208 111 C 250 91 391 89 436 119 L 478 159 Z",GLASS),
 path("M 78 229 L 111 234 L 147 194 M 550 229 L 518 234 L 484 194",stroke="#8895a1",w=1.9),
 path("M 58 246 L 573 246 L 552 308 L 80 308 Z",TRIM),
 path("M 61 246 L 572 246",stroke="#e4faff",w=4.5),
 path("M 77 311 L 553 311 L 541 321 L 90 321 Z","#3d4b54"),
 locator(110,232,"A"),locator(310,245,"B")
])
camera = "".join([
 path("M 43 297 C 60 225 97 180 153 168 L 287 159 C 375 120 477 131 572 151 L 600 237 L 529 342 L 77 349 Z",PAINT),
 path("M 140 166 C 224 119 333 91 466 114 L 528 150 L 331 177 L 142 221 L 91 227 Z",GLASS),
 path("M 282 191 L 348 276 L 359 346 M 88 302 C 208 290 323 268 447 243 L 554 214",stroke="#697989",w=2.4),
 path("M 343 268 L 505 235 L 484 273 L 362 301 Z","#29353d"),
 path("M 348 276 L 384 271 L 396 271",stroke="#f6ac60",w=3.1),
 path("M 408 273 L 431 285",stroke="#d5434c",w=2),
 locator(430,246,"C")
])
wing = "".join([
 path("M 27 306 C 57 288 126 247 171 222 C 236 190 333 202 443 214 L 532 219 L 549 248 L 533 323 L 501 358 L 316 388 L 73 379 Z",PAINT),
 path("M 117 263 C 158 238 206 211 242 207 L 341 208 L 292 223 L 184 253 Z",GLASS),
 path("M 50 348 L 282 356 L 393 319 L 526 255 L 549 255 L 533 317 L 498 361 L 338 387 L 64 381 Z",TRIM),
 wheel(287,337,45,62,-8),
 path("M 413 240 L 540 244",stroke="#e63e49",w=6),
 path("M 431 244 L 452 197 L 483 201 L 463 244 Z","#44505c",INK,1.9),
 path("M 383 186 L 444 129 C 499 121 553 135 580 154 L 605 181 L 587 212 L 537 185 L 457 185 L 435 218 Z",PAINT),
 path("M 444 129 C 513 125 563 139 584 156 L 602 180 L 575 192 L 469 175 L 435 218 L 457 159 Z","#596470"),
 locator(474,145,"D")
])
b=path("M 37 143 H1763 V713 H37 Z","#fff","#dbe2e7",1.7)+path("M611 143 V713 M1187 143 V713",stroke="#dbe2e7",w=1.5)
b+=text(65,189,"01 / FRONT LIGHT STATES",21,700)+text(644,189,"02 / SHOULDER AND CAMERA",21,700)+text(1220,189,"03 / WING UP · SEPARATE STATE",20,700)
b+=group(28,240,.89,nose)+group(594,240,.95,camera)+group(1180,204,.91,wing)
b+=text(66,620,"A  Triangular headlamp covers, flush in road state",15,700)+text(66,652,"B  The white running blade stays independent",15,700)
b+=text(644,620,"C  Camera repeater below the continuous fold",15,700)+text(644,652,"The real black piece is small; no enlarged intake",15)
b+=text(1222,620,"D  Raised wing is an alternate configuration",15,700)+text(1222,652,"Use the road-state board for the stowed wing",15)
b+=text(66,760,"Drawings explain visible surfaces only. Hidden components, section curvature and dimensions are not asserted.",17,400,SEA)
plate("02-exterior-detail-reference.svg","TIANHANG R2 / SURFACE AND ACTIVE-PART STUDIES","Visible details from photographs of the white prototype · main body configuration remains closed",b,805)

# Schematic construction views distilled from the physical wheel and carbon
# valance closeups. The illustration is normalized, not a dimensioned portrait.
wheel_card = wheel(430,476,210,212,0)
wheel_card += locator(428,476,"A")+locator(484,313,"B")+locator(579,538,"C")+locator(575,624,"D")
valance = "".join([
 path("M 0 35 L 763 35 L 761 157 Q 745 201 708 238 L 676 424 L 74 424 L 49 253 Q 13 215 2 164 Z",PAINT),
 path("M 9 63 Q 390 48 754 63 L 759 123 Q 387 107 4 121 Z",TRIM),
 path("M 12 84 Q 391 70 749 83",stroke="#e43f4d",w=7),
 path("M 45 157 L 710 157 L 677 227 L 86 229 Z","#55616b"),
 path("M 316 149 L 452 149 L 449 220 L 319 220 Z","#f2f4f6","#7b8994",2),
 path("M 69 214 Q 75 192 111 191 L 664 191 Q 695 193 706 216 L 672 395 L 92 395 Z","#37434d"),
 path("M 98 227 Q 101 215 128 212 L 652 212 Q 680 214 681 229 L 657 394 L 109 394 Z","#111b23","#52626f",3),
 *[path(f"M {cx-28} 273 L {cx-25} 256 L {cx+28} 256 L {cx+29} 273 L {cx+22} 293 L {cx-23} 293 Z","#34434c",INK,1.2) for cx in [197,319,441,563]],
 *[ellipse(cx,270,27,25,"#ad9b80","#d6c6af",2.0)+ellipse(cx-1,270,19,18,"#383737","#786c57",1.2) for cx in [197,319,441,563]],
 path("M 110 314 Q 388 306 663 314 L 658 328 Q 386 320 110 329 Z","#46535f","#283640",1.3),
 path("M 121 335 L 649 332 L 639 395 L 130 400 Z","#212d36"),
 *[path(f"M {cx-9} 329 L {cx+7} 329 L {cx+14} 393 L {cx-5} 397 Z","#465563","#202c33",1.6) for cx in [221,319,441,540]],
 locator(399,84,"E"),locator(452,179,"F"),locator(582,263,"G"),locator(485,359,"H")
])
c=path("M36 143 H1764 V899 H36 Z","#fff","#dbe2e7",1.7)+path("M878 143 V899",stroke="#dbe2e7",w=1.5)
c+=text(69,194,"01 / SIX PRIMARY SPOKES",24,700)+text(917,194,"02 / REAR VALANCE AND DIFFUSER",24,700)
c+=text(69,230,"Face-on topology aid · not a wheel-size specification",17,400,SEA)+text(917,230,"Illustrative layer separation · stowed road configuration",17,400,SEA)
c+=wheel_card+group(927,255,1.02,valance)
c+=text(73,731,"A  Small dark hub; no oversized center cap",17,700)+text(73,767,"B  Six black sculpted spokes with chamfered faces",17,700)
c+=text(73,803,"C  Silver-gray fields between spokes, not chrome spokes",17,700)+text(73,839,"D  Dark rim edge and separate low-profile rubber",17,700)
c+=text(918,731,"E  Single thin red strip inside a black full-width panel",17,700)+text(918,767,"F  White fascia and separate plate recess",17,700)
c+=text(918,803,"G  Carbon pocket with four short lipped openings",17,700)+text(918,839,"H  Deeper, separate lower duct and diffuser fins",17,700)
c+=text(71,939,"Visible exterior surfaces only. Tire sizes, wheel offset and unseen duct geometry are not inferred.",17,400,SEA)
plate("03-rear-wheel-detail.svg","TIANHANG R2 / REAR FASCIA AND WHEEL CLOSE-UP","Corrected against MotorTrend’s prototype photography and the Edmunds event rear view",c,973)
