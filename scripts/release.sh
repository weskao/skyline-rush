#!/usr/bin/env bash
# `/release` runs this instead of the shared script: the gate (What's New notes, then CI) first, then the shared release
# flow, the main → develop back-merge, and the selected production deployment. Desktop apps (RELEASE_DESKTOP) are built
# last, on this computer only, so a failed build never holds back the web release.
set -euo pipefail
case "${RELEASE_PLATFORM:-vercel}" in
  vercel) target=publish-vercel ;;
  github-pages) target=publish-github ;;
  netlify) target=deploy-netlify ;;
  *) echo "Invalid RELEASE_PLATFORM. Use vercel, github-pages or netlify." >&2; exit 1 ;;
esac
desktop=$(node "$(dirname "$0")/desktop/targets.mjs")
"$(dirname "$0")/release-gate.sh" "$@"
"$HOME/.claude/scripts/release.sh" "$@"
"$(dirname "$0")/release-back-merge.sh" || true
make -C "$(dirname "$0")/.." "$target" RELEASE_REF="v${1#v}"
for id in $desktop; do
  make -C "$(dirname "$0")/.." "desktop-$id" || {
    echo "⚠️  v${1#v} is published, but its $id app was not built. Retry on the release commit: make desktop-$id" >&2; exit 1; }
done
