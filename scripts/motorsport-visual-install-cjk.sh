#!/usr/bin/env bash
set -euo pipefail

# Keep system coverage when present. Some hosted images lack the apt package,
# so provision verified upstream fonts in the runner user's font directory.
[[ -z "$(fc-list :lang=zh-tw family)" ]] || exit 0
release=523d033d6cb47f4a80c58a35753646f5c3608a78 # Noto Sans CJK 2.004
source_url="https://raw.githubusercontent.com/notofonts/noto-cjk/$release/Sans/OTF/TraditionalChinese"
staging=$(mktemp -d)
trap 'rm -rf -- "$staging"' EXIT
for weight in Regular Bold; do
  file="NotoSansCJKtc-$weight.otf"
  curl --fail --silent --show-error --location --retry 3 --max-time 90 \
    --output "$staging/$file" "$source_url/$file"
done
(
  cd "$staging"
  sha256sum --check --strict <<'SHA256'
dce08bd4fd91aa8aa76ed8fea4b694c2dfb8550f67871e326843212ddbeb88b4  NotoSansCJKtc-Regular.otf
3ee160e5015106e3ec1a394301df54fa9bbbf8a251519984aec5c0abc50840c0  NotoSansCJKtc-Bold.otf
SHA256
)
font_root="${XDG_DATA_HOME:-$HOME/.local/share}/fonts"
install -Dm644 -t "$font_root/motorsport-cjk" "$staging"/*.otf
fc-cache -f "$font_root"
if [[ -z "$(fc-list :lang=zh-tw family)" ]]; then
  echo "Traditional Chinese glyph coverage is missing after font installation." >&2
  exit 1
fi
