#!/usr/bin/env bash
set -euo pipefail
root=${1:?Pass the visual artifact directory}
mkdir -p "$root/comparisons"
manifest="$root/comparisons/sources.json"
rm -f "$manifest"
node scripts/motorsport-visual-sheet-plan.mjs "$root" > "$manifest.tmp"
node --input-type=module -e '
  import { readFileSync } from "node:fs";
  for (const { filename, captures, concept } of JSON.parse(readFileSync(process.argv[1], "utf8")))
    for (const value of [filename, ...captures.map(({ path }) => path), concept]) process.stdout.write(value + "\0");
' "$manifest.tmp" | while IFS= read -r -d '' filename; do
  inputs=()
  for _ in 1 2 3; do
    IFS= read -r -d '' screenshot
    inputs+=(-i "$root/$screenshot")
  done
  IFS= read -r -d '' concept
  inputs+=(-i "$concept")
  filters=()
  labels=''
  for idx in 0 1 2 3; do
    filters+=("[$idx:v]scale=720:480:force_original_aspect_ratio=decrease,pad=720:480:(ow-iw)/2:(oh-ih)/2,setsar=1[t$idx];")
    labels+="[t$idx]"
  done
  ffmpeg -nostdin -hide_banner -loglevel error -y -filter_complex_threads 1 "${inputs[@]}" \
    -filter_complex "${filters[*]}${labels}xstack=inputs=4:layout=0_0|720_0|0_480|720_480" \
    -frames:v 1 -update 1 "$root/comparisons/$filename"
done
mv "$manifest.tmp" "$manifest"
