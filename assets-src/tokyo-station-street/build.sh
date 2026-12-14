#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
source_dir=assets-src/tokyo-station-street
asset_dir=public/models/tokyo-station-street
scratch=$(mktemp -d "${TMPDIR:-/tmp}/tokyo-station-street.XXXXXX")
trap 'rm -f "$scratch/raw.glb"; rmdir "$scratch"' EXIT
blender_bin=${BLENDER_BIN:-blender}
gltf_transform=${GLTF_TRANSFORM_BIN:-node_modules/.bin/gltf-transform}
mkdir -p "$asset_dir"

TOKYO_STREET_RAW="$scratch/raw.glb" "$blender_bin" --background --factory-startup \
  --python-exit-code 1 --python "$source_dir/build.py"
"$gltf_transform" meshopt "$scratch/raw.glb" "$asset_dir/tokyo-station-street.glb" \
  --quantize-position 16
node "$source_dir/check.mjs" --record
"$blender_bin" --background --factory-startup "$source_dir/tokyo-station-street.blend" \
  --python-exit-code 1 --python "$source_dir/preview.py"
