#!/usr/bin/env python3
"""Encode native browser PNGs, register exact hashes and update only the design gallery."""
from collections import Counter
from hashlib import sha256
from html import escape
from pathlib import Path
import json
from PIL import Image

here = Path(__file__).resolve().parent
repo = here.parents[3]
target = here.parent / "visual-overhaul-preview.html"
capture = json.loads((here / "capture.json").read_text())
paths = set()
result = []
seen_content = {}
for row in capture:
    key = row["id"]
    if key in paths:
        raise ValueError(f"Duplicate board path {key}")
    paths.add(key)
    png = here / "masters" / (key + ".png")
    webp = here / "screens" / (key + ".webp")
    webp.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(png) as im:
        assert im.format == "PNG"
        im.load()
        width, height = im.size
        assert abs(width - row["viewport"][0] * row["captureDpr"]) <= 1
        assert abs(height - row["viewport"][1] * row["captureDpr"]) <= 1
        if not webp.exists() or webp.stat().st_mtime_ns < png.stat().st_mtime_ns:
            im.convert("RGB").save(webp, "WEBP", quality=86, method=4)
    with Image.open(webp) as im:
        assert im.format == "WEBP" and im.size == (width, height)
        im.load()
    digest = sha256(webp.read_bytes()).hexdigest()
    match = seen_content.get(digest)
    if match:
        webp.unlink()
    else:
        seen_content[digest] = (key, str(webp.relative_to(repo)))
    result.append({
        **row,
        "nativePx": [width, height],
        "maxDisplayCssPx": [width // 3, height // 3],
        "webp": match[1] if match else str(webp.relative_to(repo)),
        "sharedBoard": match[0] if match else None,
        "masterSha256": sha256(png.read_bytes()).hexdigest(),
        "webpSha256": digest,
    })
manifest = {
    "scope": "Skyline Studio design refresh; not game captures or acceptance",
    "sourceCatalogCommit": "018d7dd5e3b6923012752a2e9a7d89c27cc90646",
    "density": "Native Chromium screenshots at documented DPR; gallery maximum <= 1/3 native pixel width, no upscaling.",
    "authoredPlates": ["source/showroom.png", "source/store.png"],
    "artworkModelVersion": None,
    "completeLegacyCoverage": sum(row.get("legacy") is not None for row in result),
    "newSubpages": sum(row.get("legacy") is None for row in result),
    "baselineBoards": sum(not row["supplement"] for row in result),
    "distinctWebP": len(seen_content),
    "masterArchive": "Skyline Rush - Studio Native PNG Masters.zip",
    "entries": result
}
(here / "delivery-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+"\n")

prefix = here.name + "/"
labels = {
    "desktop":"桌機","ultrawide":"超寬桌機","mobile-portrait":"手機直向","mobile-landscape":"手機橫向",
    "tablet-portrait":"平板直向","tablet-landscape":"平板橫向","overlay":"寬版參考",
    "foldable-folded":"折疊機｜闔上","foldable-unfolded":"折疊機｜展開",
    "foldable-segmented":"折疊機｜直向鉸鏈","foldable-horizontal-hinge":"折疊機｜水平鉸鏈",
    "overview":"設計語言與總覽","shop-categories":"試玩商城分類","interaction-states":"商品、輪框、任務與互動狀態",
    "icon-review":"沿用圖示對照","vehicle-review":"實際車款與取景比較",
}
priority = ["desktop/cars", "desktop/store", "mobile-portrait/cars", "mobile-portrait/store",
            "tablet-portrait/cars", "tablet-portrait/store", "desktop/inspection",
            "mobile-portrait/item-detail", "interaction-states/store-purchase-confirmation"]
by_id = {row["id"]: row for row in result}
e = lambda x: escape(str(x), quote=True)

def fig(row):
    src = prefix + "screens/" + (row["sharedBoard"] or row["id"]) + ".webp"
    w, ht = row["maxDisplayCssPx"]
    nw, nh = row["nativePx"]
    dw, dh = row["viewport"]
    tab = row.get("tab")
    orientation = "直向" if dh > dw else "橫向"
    links = '<a href="' + e(src) + '">原尺寸 WebP</a> · <a href="' + e(prefix + row["route"]) + '">檢視互動原型</a>'
    alias = ' · 與同畫面狀態共用圖像' if row['sharedBoard'] else ''
    return (
        f'<figure><a href="{e(src)}" aria-label="{e(row["title"])}原尺寸">'
        f'<img src="{e(src)}" alt="{e(row["title"])}｜{orientation}概念稿，非實機" width="{w}" height="{ht}" '
        f'style="--studio-art-cap:{w}px" data-master-width="{nw}" data-master-height="{nh}" loading="lazy" decoding="async"></a>'
        f'<figcaption><strong>{e(row["title"])}</strong><br>{dw} × {dh}｜原圖 {nw} × {nh}{alias}<br>{links}</figcaption></figure>'
    )

header = """<style>
#garage-studio-refresh .studio-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:1rem}
#garage-studio-refresh figure{min-width:0;margin:0;padding:.85rem;border:1px solid #50728c75;border-radius:2px 20px 2px 16px;background:linear-gradient(145deg,#162f43,#091929)}
#garage-studio-refresh img{display:block;width:min(100%,var(--studio-art-cap));height:auto;max-width:100%;margin:0 auto}
#garage-studio-refresh figcaption{margin-top:.65rem;overflow-wrap:anywhere}
#garage-studio-refresh h3{margin:1.5rem 0 .7rem}
#garage-studio-refresh summary{cursor:pointer;font-weight:750;padding:.6rem 0;min-height:44px}
#garage-studio-refresh .studio-links{display:flex;flex-wrap:wrap;gap:.65rem;margin:.8rem 0}
</style>
<section id="garage-studio-refresh" class="followup" aria-labelledby="garage-studio-title"><span class="eyebrow">SKYLINE STUDIO / DESIGN REVISION</span>
<h2 id="garage-studio-title">車庫與試玩商城｜新版完整概念</h2>
<p>保留車款、素材與圖示；Project Hub 的冰青斜切／暖色底線用於切換工作區。車款、車漆和特效保留左側車輛／右側操作；試玩商城在同一車庫內開成全寬瀏覽面。手機上的分類薄列可橫向捲動，商品詳情採可返回的底部表層。選取不等於兌換。</p>
<p>所有畫面是實際以 Chromium 繪製的獨立<strong>概念原型</strong>，不是遊戲已上線截圖、實機驗收或真實付款。環境為 ImageGen 原始板；車輛、目錄價格與舊圖示取自現有 Skyline Rush。PNG 不插值放大；本文件限制顯示寬高到原圖 1/3 以下。</p>
<nav class="studio-links" aria-label="新版車庫設計資料"><a href="garage-studio-preview/index.html">啟動設計原型</a><a href="garage-studio-preview/IMPLEMENTATION.md">版型與動態實作規格</a><a href="garage-studio-preview/delivery-manifest.json">完整畫面與 SHA-256 清單</a><a href="#garage-concept-gallery">原版設計檔案／歷史參考</a></nav>
<h3>優先審閱 · 桌機、手機、平板與獨立子頁</h3><div class="studio-grid">"""
groups = [header, "".join(fig(by_id[k]) for k in priority if k in by_id), "</div>", f"<p><strong>{len(result)} 個預覽條目（{manifest["distinctWebP"]} 張不同的 WebP）。</strong> 含 {manifest['baselineBoards']} 張基準，加原有狀態與新增獨立檢視／詳情。可依裝置與情境展開所有圖片。</p>"]
for key, title in labels.items():
    group = [row for row in result if row["id"].startswith(key+"/") and row["id"] not in priority]
    if group:
        groups.append(f'<details><summary>{e(title)} · {len(group)} 張（另有上方優先審閱頁）</summary><div class="studio-grid">')
        groups.extend(fig(row) for row in group)
        groups.append('</div></details>')
groups.append('</section>')
html = target.read_text()
begin, end = "<!-- garage-studio-refresh:begin -->", "<!-- garage-studio-refresh:end -->"
if begin in html:
    html = html[:html.index(begin)] + html[html.index(end)+len(end):]
anchor="<!-- garage-concept-gallery:begin -->"
assert html.count(anchor)==1
html=html.replace(anchor, begin+"\n"+"\n".join(groups)+"\n"+end+"\n"+anchor,1)
nav='<p class="studio-overview-link"><a href="#garage-studio-refresh">前往新版車庫與試玩商城概念</a></p>'
if nav not in html:
    pos=html.index("</h1>")+len("</h1>")
    html=html[:pos]+"\n"+nav+html[pos:]
target.write_text(html)
print(f"{len(result)} PNG/WebP pairs delivered; {manifest['completeLegacyCoverage']} regenerated legacy gallery subjects; {manifest['newSubpages']} new subpages.")
print("Device groups:", Counter(row["id"].split("/")[0] for row in result))
