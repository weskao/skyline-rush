"""Make three-column contact sheets from original art, detail boards and game captures."""
import argparse
import json
from math import isfinite
from pathlib import Path
import re

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError as err:
    raise SystemExit("Install Pillow for contact sheets: python3 -m pip install Pillow") from err

ROOT=Path(__file__).resolve().parents[1]
TRACKS=("canyon","aurora","taipei","alpine","coastal","cosmic","dune-tempest","monsoon-ruins",
        "skyfall-archipelago","volcanic-crown","stormline-megacity","frostbite-canyon")
WIDTH, HEIGHT = 380, 203
GAP=13
COLUMNS=("Original concept", "Atlas detail board", "Matched mileage, software game capture")
NAMES={"canyon":"Canyon Skyway","aurora":"Aurora Pass","taipei":"Taipei Heritage","alpine":"Alpine Rail Pass",
       "coastal":"Coastal Horizon","cosmic":"Cosmic Orbit","dune-tempest":"Dune Tempest","monsoon-ruins":"Monsoon Ruins",
       "skyfall-archipelago":"Skyfall Archipelago","volcanic-crown":"Volcanic Crown","stormline-megacity":"Stormline Megacity",
       "frostbite-canyon":"Frostbite Canyon"}


def font(name, size):
    try:
        return ImageFont.truetype(name, size)
    except OSError:
        return ImageFont.load_default()


def replay_material(track, capture, report, metres):
    drive=report.get("drive") or {}
    distance, photos=drive.get("distance"),drive.get("photos")
    if (drive.get("finished") is not True or drive.get("problems") or drive.get("collisions") or drive.get("falls")
            or type(distance) not in (int,float) or not isfinite(distance) or not isinstance(photos,list)):
        raise ValueError(f"{track}: a completed continuous replay with no reported problems is required")
    shots, stations = [], {}
    for index, target in enumerate(metres):
        matches=[photo for photo in photos if isinstance(photo,dict) and photo.get("target")==target]
        if len(matches)!=1:
            raise ValueError(f"{track}: exactly one replay photo required at {target} m")
        photo=matches[0]
        actual, altitude=photo.get("metres"),photo.get("altitude")
        shot=capture/f"{track}-drive-{target}.png"
        if (type(actual) not in (int,float) or not isfinite(actual) or not target<=actual<=distance
                or type(altitude) not in (int,float) or not isfinite(altitude)
                or photo.get("file")!=shot.name or not shot.is_file()):
            raise ValueError(f"{track}: invalid replay photo at {target} m")
        shots.append(shot)
        stations[index]=dict(target=target,sampleMetres=actual,altitude=altitude)
    return shots,stations


def read_material(track, profiles, capture, replay_metres=None):
    root=profiles/track
    refs=sorted(root.glob("0[2-5]-*.webp"))
    if len(refs)!=4:
        raise ValueError(f"{track}: four original art panels required")
    board=root/"detail-atlas"/"sector-detail-board.webp"
    if not board.is_file():
        raise ValueError(f"{track}: atlas board is missing")
    shots=[capture/f"{track}-{i}.png" for i in range(4)]
    report=json.loads((capture/f"{track}.json").read_text())
    if report.get("id")!=track or report.get("errors"):
        raise ValueError(f"{track}: incomplete or errored game capture")
    if replay_metres is not None:
        if len(replay_metres)!=4 or list(replay_metres)!=sorted(set(replay_metres)):
            raise ValueError(f"{track}: choose four distinct increasing replay metres")
        shots,stations=replay_material(track,capture,report,replay_metres)
        return refs,board,shots,{**report,"replaySheet":True},stations
    if any(not shot.is_file() for shot in shots):
        raise ValueError(f"{track}: incomplete or errored game capture")
    rows=report.get("rows",[])
    if {row.get("station") for row in rows if row.get("mounted") is True}!=set(range(4)):
        raise ValueError(f"{track}: all four scenery stations must mount")
    return refs,board,shots,report,{row["station"]:row for row in rows}


def station_caption(index, stem, station):
    target=station.get("target")
    distance=f"{target / 1000:.3f} km target" if isinstance(target,(int,float)) else "reference window"
    camera=station.get("sampleMetres")
    view = "Race" if "altitude" in station else "Camera"
    measured=f" | {view} {camera / 1000:.3f} km" if isinstance(camera,(int,float)) else ""
    altitude = station.get("altitude")
    raised = f" | Alt. {altitude:.1f} m" if isinstance(altitude,(int,float)) and abs(altitude)>=.05 else ""
    return f"{index+1} • {stem[3:].replace('-', ' ')} • {distance}{measured}{raised}"

def build(track, source, commit, destination):
    refs,board_file,shots,report,stations=source
    canvas=Image.new("RGB",(WIDTH*3+GAP*4,1115),"#121921")
    draw=ImageDraw.Draw(canvas)
    title=font("DejaVuSans-Bold.ttf",29)
    header=font("DejaVuSans-Bold.ttf",14)
    small=font("DejaVuSans.ttf",13)
    draw.text((GAP,14),NAMES[track],font=title,fill="#eff4f7")
    mode = ("continuous replay / "+report.get("motion","unspecified motion")) if report.get("replaySheet") else (
        "solo" if report.get("stationSolo") else "race scenery")
    draw.text((GAP,58),f"Skyline Rush  |  {commit}  |  {report['quality']}  |  {report['view']}  |  {mode}",
              font=small,fill="#a7b8c9")
    for i, label in enumerate(COLUMNS):
        draw.text((GAP+i*(WIDTH+GAP),91),label,font=header,fill="#f3f4f8")
    with Image.open(board_file) as image:
        board=image.convert("RGB")
    w,h=board.size
    bounds=[(0,0,w//2,h//2),(w//2,0,w,h//2),(0,h//2,w//2,h),(w//2,h//2,w,h)]
    for row in range(4):
        top=123+row*238
        draw.text((GAP,top),station_caption(row, refs[row].stem, stations[row]),font=small,fill="#cfdeea")
        with Image.open(refs[row]) as original, Image.open(shots[row]) as shot:
            images=[original.convert("RGB"),board.crop(bounds[row]),shot.convert("RGB")]
        for i, panel in enumerate(images):
            panel.thumbnail((WIDTH,HEIGHT),Image.Resampling.LANCZOS)
            x=GAP+i*(WIDTH+GAP)+(WIDTH-panel.width)//2
            y=top+22+(HEIGHT-panel.height)//2
            canvas.paste(panel,(x,y))
    draw.text((GAP,1088),"Nearby authored mileage, not identical camera lenses. Concept art is not a survey or a performance result.",
              font=small,fill="#a7b8c9")
    canvas.save(destination,quality=86,optimize=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture",type=Path,required=True)
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--commit",required=True,help="Exact commit used to make the game captures")
    parser.add_argument("--replay-metres",help="Four increasing whole-metre photo targets from a completed replay; select one track")
    parser.add_argument("tracks",nargs="*")
    args=parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{7,40}",args.commit):
        parser.error("--commit must be a hexadecimal Git SHA")
    pick=tuple(dict.fromkeys(args.tracks)) or TRACKS
    if any(track not in TRACKS for track in pick):
        parser.error("Unknown atlas track")
    replay_metres=None
    if args.replay_metres is not None:
        if len(pick)!=1 or not re.fullmatch(r"\d{1,5}(,\d{1,5}){3}",args.replay_metres):
            parser.error("--replay-metres needs one track and four comma-separated whole metres")
        replay_metres=[int(n) for n in args.replay_metres.split(",")]
    profiles=ROOT/"docs/designs/3d-pipeline/track-profiles"
    try:
        materials=[read_material(track,profiles,args.capture,replay_metres=replay_metres) for track in pick]
    except (OSError, ValueError, KeyError) as err:
        parser.exit(1, f"{err}\n")
    args.output.mkdir(parents=True,exist_ok=True)
    for track,source in zip(pick,materials,strict=True):
        build(track,source,args.commit,args.output/f"{track}.jpg")
    print(f"Wrote {len(pick)} atlas comparison sheet(s).")


if __name__=="__main__":
    main()
