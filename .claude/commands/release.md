---
description: Release Skyline Rush with performance and interaction preflight, What's New review, then tagging and publication
argument-hint: "[version] [-y|--yes]   e.g. /release 0.22.0"
---

# Release (Skyline Rush)

This project's `/release` wraps the shared release command: apart from the version bump (Phase V),
nothing is committed, tagged or pushed for the release until the version's in-game What's New notes
pass every check.

## Phase 0 — Survey

Run the read-only `release-prep.sh` survey from Phase 0 of
`$HOME/.claude/commands/release.md` with `$ARGUMENTS` unchanged. Identify the intended
candidate and resolve the version before checking notes: the version
token in `$ARGUMENTS`, else ask with `AskUserQuestion`, first option `<SUGGESTED> (Recommended)`
from the survey. Later phases reuse this answer and do not ask again.

## Phase V — Version bump (as soon as the version is settled)

Full CI must run at the version being released: What's New opens by itself, and the archive shifts, only
once `package.json` carries it. Commit `package.json` before the candidate is merged into `main`, on the
branch that will be merged (`develop`, or `hotfix/<name>` for a hotfix):

```bash
"$HOME/.claude/scripts/release-version.sh" <version>   # changes only the version line of package.json
```

Commit it alone as `chore(release): bump version to <version>` and push. Never start the message with
`docs: release `: CI skips the browser suite for that prefix on `main`. Skip the commit when
`package.json` already has the version. If the release is cancelled or its version changes, commit the
right version again. Candidate already on `main` without the bump → commit it on `develop` and merge again.

## Phase Q — Performance and interaction preflight

For `$release` or `/release`, run the [Skyline Rush release preflight](../skills/skyline-release-preflight/SKILL.md)
on the intended candidate after the read-only survey. Finish the shared branch gate with
the user's authorized integration once the review and retest pass. Recheck changes on the
integrated candidate and use its commit for CI and release verification before Phase N.

## Phase N — What's New notes (before release intro and version writes)

版本確定後，在對話中列出預計發佈版本、上一版、公告日期，以及該版本在
`src/release-notes-data.ts` 的完整公告：每項標題與內容都包含 English + 繁體中文。
即使公告已審核通過，也必須展示全文；不能只回報檢查通過、摘要或檔案路徑。
若審核修改公告，在最終核准前再次展示最後版本，避免核准的內容與看到的不同。

展示公告時，每項標示附帶的圖片／影片（檔案路徑）或「不需要」。需要展示效果的項目（新特效、
新動作、畫面或車輛行為改變）若沒有實機截圖或影片，先依 `docs/release-announcements.md` §6 第 2 步
補上，再進入下面的檢查；修正、規則調整或紀錄說明不需要附圖。影片與截圖只在這裡、正式發佈前
用要發佈的程式錄一次；平時 `develop` 有改動時不錄、也不重錄。

1. `node scripts/check-release-notes.mjs <version>` — read-only.
   - **Passes** → go to Phase T.
   - **No entry for the version** → stop. The notes are written first, as the `version: UPCOMING`
     entry (`.claude/rules/release-notes.md`); the check finds it under any
     version newer than every released entry; offer to draft them from `node scripts/check-release-notes.mjs --changes` (player-facing
     commits since the last tag), rewritten as player copy, then review them.
   - **Copy problems, not reviewed, or changed since review** → run
     `.claude/commands/review-release-notes.md` with the version: automatic check, fresh-eyes
     sub-agent review, the user's answers (every `AskUserQuestion` carries a "(Recommended)" first
     option), then `--approve`.
2. After an approval, commit `src/release-notes-data.ts` and `scripts/release-notes-reviews.json`
   together on the release branch (`docs(release): review <version> notes`) and push it: the gate
   only tags a commit that is on `origin/main` with a green CI run, and waits for a running one.
3. Re-run step 1; continue only when it passes.

`-y` / `--yes` skips the intro approval only, never a notes question.

## Phase F — Firestore rules (after Phase A, before Phase B)

The site publishing step does not deploy `firestore.rules`. If this release changes the
rules, production Firestore must accept the new save format **before** the new site goes live.
Otherwise signed-in players' cloud saves are rejected (example: layout-2 bests such as `coast@2`).

1. Compare against the last release tag:

   ```bash
   git diff --quiet "$(git describe --tags --abbrev=0 --match 'v*')" HEAD -- firestore.rules
   ```

   Exit 0 means the rules are unchanged: go to Phase B and say "Firestore rules unchanged" in the
   final report. Exit 1 means they changed: continue.
2. Show the rules diff. The new rules must still accept every document the currently published
   site writes, because rules go live before the site does. If they would reject an old-format
   write, stop and ask the user. `pnpm run test:cloud` must pass on this commit.
3. Ask with `AskUserQuestion`; the first option is "Deploy Firestore rules now (Recommended)".
   `-y` never skips this question. Without approval, stop and do not run Phase B.
4. Deploy with the same pinned `firebase-tools` that `test:cloud` uses:

   ```bash
   KEY="$HOME/.config/firebase/skyline-rush-weskao-sa.json"
   test -f "$KEY" && GOOGLE_APPLICATION_CREDENTIALS="$KEY" \
     pnpm dlx firebase-tools@15.34.1 deploy --only firestore:rules --project skyline-rush-weskao
   ```

   firebase-tools authenticates with the service-account key (`FIREBASE_TOKEN` / `login:ci` is
   deprecated and no longer used). Key missing → stop and point the user to "Rules deploy
   credentials" in `docs/cloud-save.md`.
5. Continue to Phase B only after the output reports the rules were released. Run Phase B with
   `FIRESTORE_RULES_DEPLOYED="$(git hash-object firestore.rules)"` in its environment:
   `scripts/release-gate.sh` refuses to tag changed rules without it. Put the deploy result in the
   final report and the Telegram notice.

**Rollback:** roll back the site only (revert the release on `main` or re-release the previous
version) and leave the new rules live. They accept old and new save formats, while the old rules
would reject every later save from players who already stored new keys (e.g. `coast@2`).

## Phase D — Publishing platform (ask before Phase B)

Call `AskUserQuestion` with these options in order. With `-y` or `--yes`, select Vercel.

1. **Vercel (Recommended)** — set `RELEASE_PLATFORM=vercel`.
2. **GitHub Pages** — set `RELEASE_PLATFORM=github-pages`.
3. **Netlify** — set `RELEASE_PLATFORM=netlify`. Ensure the Netlify CLI is already authenticated.

Pass `RELEASE_PLATFORM` to `scripts/release.sh` in Phase B along with the approved intro and
any Firestore acknowledgement. The script publishes to the selected platform after creating
the GitHub Release. For Vercel and GitHub Pages, watch the dispatched CI run for the release tag
until the production URL smoke check completes. Netlify verifies the published deployment ID
through its existing Make target. Include the selected platform and observed result in the report.

## Phase M — Desktop apps (ask on every release, before Phase B)

Call `AskUserQuestion` on every run, whatever the last release chose. `-y` / `--yes` never skips this
question and never picks an answer: `scripts/release.sh` stops before the gate when `RELEASE_DESKTOP` is unset.

1. **建置 macOS 版 (Recommended)** — set `RELEASE_DESKTOP=mac`.
2. **這次不建置桌面版** — set `RELEASE_DESKTOP=none`.

Targets live in `scripts/desktop/targets.mjs`; a new platform adds its option here. Pass `RELEASE_DESKTOP` to
`scripts/release.sh` in Phase B. After the web release is out, the script runs `make desktop-mac`, which builds
the DMG on this computer and starts the game from it. The DMG stays in `dist-desktop/`: do not attach it to
the GitHub Release, upload it or notarize it. Put its path, size, SHA-256 and the check's result in the
final report and the Telegram notice, or say that the desktop app was not built this time.

## Phase W — Wave 3 preview data (1.0.0 only, before Phase B)

From 0.33.0 the Vercel, Pages and Netlify deploys build with `GARAGE_VFX_RELEASE_MODE=trial` and
`VITE_WAVE3_FIRESTORE_PREVIEW=1` (`ci.yml`, `Makefile`), so releases before 1.0.0 skip this phase.
For 1.0.0, follow "Reset at the public 1.0.0" in `docs/cloud-save.md`: keep both settings, ship the
guest-wallet reset in the release, and ask with `AskUserQuestion` (first option "Reset Wave 3 preview
data now (Recommended)"; `-y` never skips it) before deleting `wave3PreviewEconomy`. Report the
result in the final report and the Telegram notice.

## Phases T, A and B

**Before Phase B, show the browser result at the new version.** On the exact `main` commit being released,
run the lines below. Continue only when the first prints `<version>` and every listed job is `success`; put
both in the final report. `skipped` jobs mean a docs-only push on top of a commit with the same
`package.json`: list the jobs of that commit's run instead.

```bash
git show origin/main:package.json | grep '"version"'
RUN=$(gh run list --workflow ci.yml --branch main --commit "$(git rev-parse origin/main)" --limit 1 --json databaseId --jq '.[0].databaseId')
gh run view "$RUN" --json jobs --jq '.jobs[] | select(.name | test("^(browser-tests|cloud-save|world-tour)")) | "\(.name) \(.conclusion)"'
```

Follow Phases T and A, then Phases F, D, M and W above, then Phase B and the final report of
`$HOME/.claude/commands/release.md` unchanged.
`RELEASE_SCRIPT` resolves to this project's `scripts/release.sh`, whose `scripts/release-gate.sh`
re-runs the notes check first, then requires `main` = `origin/main`, `package.json` already at the version,
a green CI run and `pnpm test` + `pnpm run build`, before the shared script writes the changelog, commits, tags,
pushes and creates the GitHub Release. Last, `scripts/release-back-merge.sh` pushes a merge of
`main` into `develop`; if it prints `⚠️  main → develop back-merge not done`, report it in the
final report and run the manual merge it prints after the user approves.


## 發版簡介與完成通知

- Phase A 的 GitHub Release 簡介也在對話中列出，與版本一起依共享流程確認；
  `-y` 只略過原有確認，不略過公告與簡介的展示。
- 發版後在對話中列出實際版本、發版 commit、GitHub Release 連結、CI 與網站部署結果，
  並再次附上實際發佈的完整中英公告與 GitHub Release 簡介。
- 對話與 Telegram 都採清楚分段：版本資訊 → 更新公告 → Release 簡介 → 驗證結果。
  使用 Markdown 標題、粗體欄位、項目清單與段落留白；每項公告分開呈現繁體中文與
  English，Release／CI／網站使用有名稱的獨立連結，不貼整段原始 log。
  版本資訊包含本版、上一版、公告日期與發版 commit；驗證結果區分成功、失敗、進行中
  及略過。全文過長則依段落分則發送並標示順序，每則仍保留標題與版本；不截斷公告，
  也不使用手機難閱讀的寬表格或整段程式碼框。
- 所有 release 相關 Telegram 訊息（完整公告、進度、成功、失敗及補送）一律使用
  `send-rich`，每次明確呼叫 `sendRichMessage`；`-y` 不略過通知或格式要求。
  本專案此規則優先於 `telegram-send` skill 的一般 `send` 範例，不使用依內容自動路由
  的 `send`，也不直接使用 `sendMessage` 傳送 release 訊息。
- 使用 `telegram-send` skill，把相同的版本資訊、完整公告、簡介、Release／CI／網站連結
  及略過或未完成的驗證送到既有預設 bot chat：

  ```bash
  bash "$HOME/.claude/scripts/tg-send.sh" send-rich "<依上述格式排版的版本資訊、公告全文與驗證結果>"
  ```

  不指定新收件者。只有回傳 `tg-send: sendRichMessage OK message_id=<integer>`，
  才能宣稱 rich 格式已送達，並在對話保留 `message_id: <integer>`。
  共用腳本在 rich 重試失敗後仍可能降級為 `sendMessage`；遇到此回傳，必須明確回報
  「內容已送達，但 rich 格式失敗」，保留該 ID，不得把 exit 0 或純文字送達當成 rich
  成功，也不要盲目重送造成重複通知。沒有實際 ID 時回報未確認送達。
  若尚在部署，清楚標示，完成或失敗後以 `send-rich` 補送最終結果；通知失敗不回滾
  已建立的 release。
