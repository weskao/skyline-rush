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
  while IFS= read -r surface; do
    case "$surface" in
      home) concept=09-desktop-home ;;
      modes) concept=13-desktop-modes ;;
      tracks) concept=13-desktop-tracks ;;
      garage|studio) concept=12-desktop-garage ;;
      race|pause|countdown|flight) concept=10-desktop-race ;;
      results|results-ordinary) concept=14-desktop-results ;;
      settings) concept= ;;
    esac
    case "$case_name/$surface" in
      *390x844*/home|*320x568*/home) concept=11-mobile-home-portrait ;;
      *390x844*/race|*320x568*/race|*390x844*/flight|*320x568*/flight) concept=11-mobile-race-portrait ;;
      *844x390*/race|*844x390*/flight) concept=11-mobile-race-landscape ;;
    esac
    inputs=()
    for side in baseline redesign candidate; do
      dir="$root/$side/$case_dir"
      screenshot=$(node --input-type=module -e '
        import { readFileSync } from "node:fs";
        const { records } = JSON.parse(readFileSync(process.argv[1], "utf8"));
        const shot = records?.find(record => record.surface === process.argv[2])?.screenshot ?? process.argv[2] + ".png";
        if (!/^[a-zA-Z0-9.-]+\.png$/.test(shot)) throw Error("Invalid screenshot filename: " + shot);
        console.log(shot);
      ' "$dir/visual-records.json" "$surface")
      inputs+=(-i "$dir/$screenshot")
    done
    count=3
    layout='0_0|720_0|0_480'
    if [[ -n "$concept" ]]; then
      inputs+=(-i "$concepts/$concept.webp")
      count=4
      layout+='|720_480'
    fi
    filters=()
    labels=''
    for ((idx = 0; idx < count; idx++)); do
      filters+=("[$idx:v]scale=720:480:force_original_aspect_ratio=decrease,pad=720:480:(ow-iw)/2:(oh-ih)/2,setsar=1[t$idx];")
      labels+="[t$idx]"
    done
    ffmpeg -nostdin -hide_banner -loglevel error -y -filter_complex_threads 1 "${inputs[@]}" \
      -filter_complex "${filters[*]}${labels}xstack=inputs=$count:layout=$layout" \
      -frames:v 1 -update 1 "$root/comparisons/$case_name-$surface.png"
  done < <(node --input-type=module -e '
    import { evidenceSurfaces } from "./tests/helpers/motorsport-visual-matrix.mjs";
    console.log(evidenceSurfaces.join("\n"));
  ')
done
