#!/usr/bin/env bash
set -euo pipefail
root=${1:?Pass the artifact directory containing baseline, redesign and candidate}
concepts=docs/designs/motorsport-ui-overhaul/concept-art
mkdir -p "$root/comparisons"
for after in "$root"/candidate/*/visual-records.json; do
  case_dir=$(basename "$(dirname "$after")")
  case_name=$(node --input-type=module -e '
    import { readFileSync } from "node:fs";
    const { viewport, locale } = JSON.parse(readFileSync(process.argv[1], "utf8"));
    console.log(viewport.width + "x" + viewport.height + "-" + locale);
  ' "$after")
  for surface in home modes tracks garage studio race pause results; do
    case "$surface" in
      home) concept=09-desktop-home ;;
      modes) concept=13-desktop-modes ;;
      tracks) concept=13-desktop-tracks ;;
      garage|studio) concept=12-desktop-garage ;;
      race|pause) concept=10-desktop-race ;;
      results) concept=14-desktop-results ;;
    esac
    case "$case_name/$surface" in
      *390x844*/home) concept=11-mobile-home-portrait ;;
      *390x844*/race) concept=11-mobile-race-portrait ;;
      *844x390*/race) concept=11-mobile-race-landscape ;;
    esac
    filters=()
    for idx in 0 1 2 3; do
      filters+=("[$idx:v]scale=720:480:force_original_aspect_ratio=decrease,pad=720:480:(ow-iw)/2:(oh-ih)/2,setsar=1[t$idx];")
    done
    ffmpeg -hide_banner -loglevel error -y \
      -i "$root/baseline/$case_dir/$surface.png" -i "$root/redesign/$case_dir/$surface.png" \
      -i "$root/candidate/$case_dir/$surface.png" -i "$concepts/$concept.webp" \
      -filter_complex "${filters[*]}[t0][t1][t2][t3]xstack=inputs=4:layout=0_0|720_0|0_480|720_480" \
      -frames:v 1 -update 1 "$root/comparisons/$case_name-$surface.png"
  done
done
