# Reproduce the Motorsport visual evidence on macOS

Use a clean checkout of the feature branch, Node 22.12 or later, its pinned pnpm version,
Google Chrome, and system FFmpeg. The worktrees are temporary and detached. None of
these commands pushes, merges, or deploys.

```bash
BASE=5d2b1c3429ce114af1f9ae791f29abd80335e5c9
PRESERVATION=4e907434cdab9ff80515df560c9756b443c3d544
CANDIDATE=$(git rev-parse HEAD)
test -z "$(git status --porcelain)" || { echo 'Capture from a clean checkout'; exit 1; }
REPO=$PWD
WORK=$(mktemp -d)
OUT="$WORK/evidence"
mkdir -p "$OUT"
for side in baseline redesign candidate; do
  case "$side" in
    baseline) SHA=$BASE ;;
    redesign) SHA=$PRESERVATION ;;
    candidate) SHA=$CANDIDATE ;;
  esac
  DIR="$WORK/$side"
  git cat-file -e "$SHA^{commit}" 2>/dev/null || git fetch origin "$SHA"
  git worktree add --detach "$DIR" "$SHA"
  if [ "$side" != candidate ]; then
    cp tests/motorsport-visual-evidence-browser.spec.js "$DIR/tests/"
    cp tests/helpers/motorsport-visual-matrix.mjs "$DIR/tests/helpers/"
  fi
  (
    cd "$DIR"
    pnpm install --frozen-lockfile
    pnpm exec playwright install ffmpeg
    pnpm run build
    MOTORSPORT_VISUAL=1 GITHUB_SHA="$SHA" pnpm exec playwright test \
      tests/motorsport-visual-evidence-browser.spec.js --workers=1 --retries=0 --output="$OUT/$side"
  ) || exit 1
done
(
  cd "$WORK/candidate"
  pnpm exec playwright test tests/foldable-layout-browser.spec.js --workers=1 --retries=0 \
    --grep 'hinge keeps controls reachable|stacked segments protect controls' --output="$OUT/foldable-candidate"
)
cd "$REPO"
node scripts/motorsport-visual-compare.mjs "$OUT" "$BASE" "$CANDIDATE"
node scripts/motorsport-visual-compare.mjs "$OUT" "$PRESERVATION" "$CANDIDATE" preserve-current
bash scripts/motorsport-visual-sheets.sh "$OUT"
printf 'Visual evidence: %s\n' "$OUT"
```

`baseline/`, `redesign/`, and `candidate/` contain the original full-resolution PNGs
and per-case `visual-records.json`. Set `MOTORSPORT_VISUAL_VIDEO=1` on the capture command
if you also want a Playwright video. Each sheet in `comparisons/`
places the original and pinned preservation reference on top, and the candidate and
concept below. Settings has no matching concept and leaves the fourth cell empty.
The clocks used by the 3-2-1 capture are held only in the test until the actual game HUD
is visibly showing 3; the separate race capture waits until GO disappears. The same fixture
runs for all three revisions. The camera and simulation state are recorded for review.
A geometry report does not
measure concept similarity or replace visual or physical-device acceptance.

The preservation run checks the branch against a fixed revision after the intentional Home,
Mode, Track, Garage, HUD and Results redesign. The same 1.5% per-axis geometry threshold,
scene-identity checks, and full surface matrix apply; visibility changes also fail. The historical
Stage 17 portrait-gauge exception applies only to the legacy `preserve` mode, not
`preserve-current`. Keep [the earlier reference and its reported deltas](https://github.com/weskao/skyline-rush/actions/runs/47459947644)
for audit; it compared against `af2f1808`, before these deliberate layout changes. A passing
preservation gate is not approval of the art or release.
