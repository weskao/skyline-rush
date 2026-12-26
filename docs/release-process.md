# Release process: What's New notes and the release gate

Read before writing or editing What's New / release notes, and before running `/release`. Scoped rule: `.claude/rules/release-notes.md`; dialog and data design: `docs/release-announcements.md`.

## Player-facing release announcement writing

Every What's New announcement and release note shown **inside the game** must be written
from the player's point of view in **plain, inviting language**. Describe what players
can now do, see, discover or enjoy, and why the change matters to them. Do not expose
implementation details or developer jargon such as CI, TDD, Firestore, shader, refactor,
schema, internal file names or framework names. Replace technical labels with everyday
benefits (e.g. "Other cars react more naturally when bumped", not "Unified AI collision
physics"). Write and review **both English and Traditional Chinese (zh-TW)** copy together,
with native-sounding wording rather than word-for-word translation. Show only features
that genuinely shipped in the announced version; never present a mockup or roadmap item
as released. Images are optional and must match the shipped content; always provide
readable text when an image is missing. Follow `docs/release-announcements.md`.

Every release ships its What's New notes. The workflow — `version: UPCOMING` entry, media,
`/review-release-notes`, the release gate and highlight ordering — is in
`.claude/rules/release-notes.md`.

## Release

`$release` and `/release` use the project command's Phase Q after the read-only survey.
The [release preflight](../.agents/skills/skyline-release-preflight/SKILL.md) profiles the candidate,
reproduces and fixes problems with regression tests, and reviews the result before notes approval.
Interaction fixes live on a separate branch until authorized integration. Repeat the affected
checks on the integrated candidate and match the full GitHub `quality-gate` to its commit.
Codex discovers the skill in `.agents/skills`. Claude Code uses the same file through the
project link in `.claude/skills`.

As soon as the version is settled, `/release` commits it to `package.json` on the branch that goes to
`main` (Phase V), so the full CI on `develop` and `main`, browser suite included, runs at the version
being released. In 0.36.0 the bump came with the release commit, whose CI skips the browser suite, and a
test that What's New breaks only at a new version turned red after publishing.

After Phase Q, the project command checks the version's What's New notes and, when they are new
or changed, runs `/review-release-notes` and commits the approved review before drafting the
release intro. It then runs `scripts/release.sh`: `scripts/release-gate.sh`
re-checks the notes, then refuses to tag unless `main` equals
`origin/main`, `package.json` there already has the version, that exact commit has a successful CI run
on `main` (a running one is waited for) and
`pnpm test` + `pnpm run build` pass; only then does the shared release script commit, tag and publish.
A red or missing run means fix the root cause, commit, push, wait for green and run `/release` again —
never tag around the gate. The release command asks for Vercel (recommended), GitHub Pages or
Netlify before creating the release. The default is Vercel, including when running with `--yes`.
For Vercel and GitHub Pages, the script dispatches CI on the exact release tag. CI rechecks unit
tests, confirms the code passed the full suite on `main` through `release-verified`, deploys the
build, and checks the public URL. Netlify uses the existing local production target.

- `make publish-vercel` (also `make deploy`) publishes remote `main` to Vercel.
- `make publish-github` publishes remote `main` to GitHub Pages.
- Add `RELEASE_REF=vX.Y.Z` to either command to retry a release tag.
- `make deploy-netlify` publishes the local checkout to Netlify.

### Desktop apps

`/release` asks on every run whether to build the macOS app, and `-y` does not skip the question. The answer goes to
`scripts/release.sh` as `RELEASE_DESKTOP=mac` or `none`; without one it stops before the release gate. The app is built
last, after the web release is published, so a failed build never holds the web release back. Retry it with
`make desktop-mac` on the release commit.

`make desktop-mac` needs an Apple silicon Mac. It leaves the DMG in `dist-desktop/` and then plays the app from that DMG,
which opens a window for about a minute. Nothing is uploaded. The app has only an ad-hoc signature, so other Macs refuse
to open it until it is signed with a Developer ID and notarized.

A new platform needs one entry in `scripts/desktop/targets.mjs`, a `desktop-<id>` make target and an option in
`.claude/commands/release.md`. `tests/desktop-release-flow.test.js` fails while any of these is missing.

For Vercel, configure the Actions secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`,
and the Actions variable `VERCEL_PRODUCTION_URL` with the public production URL. CI uploads the
verified static build using Vercel's Build Output API. Bring the workflow to `main` before invoking
the new publishing targets.

## Motorsport UI/UX release rechecks

Development may proceed with owner-approved provisional checks. Before tagging, `scripts/release-gate.sh` runs `node scripts/check-motorsport-release.mjs <version>`. Both the dedicated TODO and the release recheck register must contain completed checklists, with no applicable open boxes or provisional tags. For v0.35.0, the v0.35.1 hotfix and v0.36.0, the owner deferred the explicitly marked unfinished Stage 18 TODO items to the next release. Current features and all release rechecks remain required. This check runs in addition to CI, notes review and release approval. Resolve an unavailable original reference explicitly with the owner and attach actual evidence to every recheck before marking it complete. Ordinary development CI can proceed while manual rechecks are pending.
