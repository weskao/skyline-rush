# Cloud save operations

GitHub Pages continues to host the website. Google sign-in and Firestore use the Firebase Spark project `skyline-rush-weskao`; Firebase Hosting is not required. The published GitHub Pages domain and `skyline-rush.netlify.app` (`make deploy-netlify`, which refuses to deploy while it is missing) must remain in Firebase Authentication's authorized domains.
The game keeps versioned race results in `saves/{uid}`, permanent per-ruleset Mode/Stunt bests in `modeBests/{uid}`, and an intentionally minimal Google display name/email cache in `accounts/{uid}`. The three document paths are private by UID. Firebase Authentication remains the identity source of truth; no Google passwords or OAuth tokens are saved in Firestore. Device settings and Ghosts remain in browser storage.

## Local verification

Install Node dependencies with `pnpm install --frozen-lockfile`, have Java 21 or newer and Google Chrome available, then run:

```sh
pnpm test
pnpm run test:cloud
pnpm run build
```

`test:cloud` starts local Firebase Auth and Firestore emulators. Its Google account form uses mock identities and does not touch production data. The browser tests cover map recovery after clearing site data, account switching, export and delete, reconnect, and concurrent devices. Firestore rules tests cover owner-only reads, writes and deletion.

## Wave 3 Firestore preview

`VITE_WAVE3_FIRESTORE_PREVIEW` is a strictly opt-in build-time switch: only `=1` enables Firestore preview storage, in every Vite mode. Set it where Vite runs and rebuild when changing it. The preview uses the existing Google sign-in and Firebase project. Enable it only for a project whose deployed Rules already allow `wave3PreviewEconomy`.

| Garage mode | Setting omitted | `=1` | `=0` |
| --- | --- | --- | --- |
| `trial` | Same as `=0` | Wave 3 with Firestore | Wave 3 with guest storage and signed-in in-page state |
| `released` | Same as `=0` | Wave 3 with Firestore | Wave 3 excluded |
| `coming-soon` | Wave 3 excluded | Configuration error | Wave 3 excluded |

From 0.33.0 the GitHub Pages deploy (`.github/workflows/ci.yml`) and `make deploy-netlify` build with `GARAGE_VFX_RELEASE_MODE=trial` and `VITE_WAVE3_FIRESTORE_PREVIEW=1`, so signed-in players' trial wallets sync through Firestore. Every other build keeps the switch off. Any other deployment that turns it on must first deploy the Firebase Rules and indexes; they are deployed separately.

```sh
VITE_WAVE3_FIRESTORE_PREVIEW=1 make dev
pnpm run test:cloud
GARAGE_VFX_RELEASE_MODE=released VITE_WAVE3_FIRESTORE_PREVIEW=1 pnpm run build
GARAGE_VFX_RELEASE_MODE=released VITE_WAVE3_FIRESTORE_PREVIEW=0 pnpm run build
```

### Storage and maintenance

- A signed-out player uses the guest device key `skyline-rush-wave3-demo:v1:guest`. Google sign-in switches to the Firebase UID's preview document when the flag is on. Signing out restores the guest save. Previous local UID checkpoints are ignored, and guest balances are never uploaded. A failed authenticated write keeps the last confirmed snapshot and reports the operation as unavailable.
- Firestore uses one owner-only document at `wave3PreviewEconomy/{uid}`. The envelope is `{ version: 1, checkpoint: string }`. The application validates the decoded checkpoint, including the UID, schema version, size, currency balances, mission state, inventory and recent replay IDs. The payload is capped at 64 KiB and exempt from Firestore indexing. Update the codec, rules, adapter and regression fixtures together if the format changes.
- The Firestore adapter stages gameplay mutations inside a transaction using the server document and publishes the new state after commit. Keeping the balances, rewards and replay IDs together allows a retry to recognize a previously recorded completion. The client ignores checkpoints after seven days without a saved operation. Firestore retains the physical document until deletion.
- When a signed-in browser comes back online, the trial wallet reads the latest confirmed checkpoint. A failed read keeps the last confirmed balance and collection. Redemption retries use the current server balance and inventory inside the transaction. A cosmetic already unlocked in another tab costs nothing on retry.
- The cloud-save delete action removes the preview document in every build, including builds with the preview off, so data written by an earlier preview build does not survive. It first commits the `saves`, `modeBests` and `accounts` batch, then deletes `wave3PreviewEconomy/{uid}` on its own (`src/cloud-delete.ts`). A `permission-denied` result there is ignored because a project without the preview rule cannot hold that document; any other error is reported. For a full cleanup, turn off the flag and remove the preview write rule, then delete `wave3PreviewEconomy` in the intended project. The ordinary `saves`, `modeBests` and `accounts` collections do not hold Wave 3 balances. Keep the preview data out of the formal Go economy when that launches.

### Reset at the public 1.0.0

The 0.33.0 → 1.0.0 builds are a dress rehearsal: the store, purchases and sync run as they will at
launch, and 1.0.0 only restarts every balance from zero.

- Keep both deploy settings. Switching to `released` is a separate decision: it also locks the
  non-default catalog skins (`docs/garage-release-policy.md`), and `released` without `=1` drops
  Wave 3 entirely.
- Delete the preview data right before the 1.0.0 tag goes live, after the user confirms (it cannot
  be undone):
  `pnpm dlx firebase-tools@15.34.1 firestore:delete wave3PreviewEconomy --recursive --project skyline-rush-weskao --force`
- Guest wallets live on each device (`skyline-rush-wave3-demo:v1:guest`) and Firestore cannot reach
  them. They expire after seven days without play; zeroing them on launch day needs a one-time
  client change in the 1.0.0 release (for example a new storage key), with its own test.

## Account data and safe progress restore

- Google login caches only `displayName` and `email` in `accounts/{uid}`, reading existing fields to avoid duplicate writes. Empty/invalid Google values do not wipe previously saved valid values. This uses the existing Spark database.
- Permanent mode records are synced separately from the last 50 `modeHistory` items. Private `modeBests/{uid}` contains versioned `bests` and `stunts` maps (maximum 200 entries each); device-specific Ghost traces remain local.
- The race results panel shows one cloud line for the finished race (not on pause, not in Free Drive, which saves nothing): syncing, then "saved to the cloud" only after Firestore acknowledges the write, or "not synced yet, saved on this device" when it fails or is offline. Signed out, it explains backup and offers the same sign-in button; the outcome (signed in and synced, sync failed, sign-in failed, or a neutral "cancelled" when the popup is closed) appears inline. "Connected" means signed in with any provider, so another provider would need no results-UI change (`src/result-cloud-status.ts`).
- Focusing or hovering a sign-in button preloads Firebase's popup helper (`prepareCloudSignIn`), so the click opens the popup at once. Loading it after the click let Chrome block the popup on a slow connection. A popup the browser still refuses (`auth/popup-blocked`) asks the player to allow pop-ups for the site.
- The Cloud save dialog shows the current Google name, email and avatar with a fallback. The Sync now action reuses the normal transaction path; only acknowledged Firestore writes update the successful sync time.
- The one-time Vantaire GT test drive stores the start as optional `gtTrialStartedAt` in the race save. For participating
  clients, sync keeps the earliest start across devices, including expired starts. Guest test drives use browser storage.
  Permanent GT access derives from the 18-star Career threshold, and the saved car preference is checked against access
  before a race. Older saves without a trial start remain readable.
- Switching Google identities keeps per-account local snapshots, including unsynced permanent results. Deleting cloud progress uses a single Firestore batch to delete `saves/{uid}`, `modeBests/{uid}` and `accounts/{uid}`; a local deletion marker blocks any accidental re-upload until browser cleanup has succeeded.
- Export generates a versioned JSON save with permanent records but without Google account metadata or Ghosts. Import accepts at most 1 MiB and validates the schema before merging. Neither operation upgrades the Firebase plan.
- **Production deployment is separate**: merging this branch or building the site does not deploy changed Firestore Rules. Do not test live private documents until both the published site and its rules are updated. Verify Spark quotas in Firebase Console and test with real Google accounts on Chrome and Safari.

## Spark usage and release

Check the [Firestore Usage dashboard](https://console.firebase.google.com/project/skyline-rush-weskao/firestore/usage) before publishing and periodically afterward. The [current Spark limits](https://firebase.google.com/docs/firestore/quotas) include 1 GiB stored, 50,000 reads per day, 20,000 writes per day and 20,000 deletes per day; verify the live dashboard because quotas can change. The normalized save has at most 50 entries in each history list, and the test exercises a full 50-entry mode history below 256 KiB. No frame-by-frame writes are sent to Firestore. The app checks the result of local storage writes before saying an unsynced copy exists; if both stores fail, it asks the player to keep the tab open and export the current race progress.

Publishing needs the updated `firestore.rules` and the website code. The feature branch alone does not update the live site. After an explicitly authorized release, deploy the rules and the site through the project's release process, then test with a real Google account on the published URL. Validate a second device and iPhone Safari. Until that happens, the live login, deletion and restore flow are unverified.

### Rules deploy credentials

Rules deploys authenticate with a service-account key through `GOOGLE_APPLICATION_CREDENTIALS`; the deprecated `FIREBASE_TOKEN` (`firebase login:ci`) flow is not used. One-time owner setup in the Google Cloud console (IAM & Admin → Service Accounts) for `skyline-rush-weskao`:

1. Create a service account such as `firebase-rules-deployer` with the roles **Firebase Rules Admin** and **Service Usage Consumer**. If a deploy fails with a permission error, add only the role it names.
2. Create a JSON key and save it outside the repository at `~/.config/firebase/skyline-rush-weskao-sa.json` with mode `600`. Never commit it; rotate it by creating a new key and deleting the old one.

## Device-only data decision

Music and SFX volume, controls, graphics, language, selected paint and recent Custom choices depend on the device or are easy to choose again. Ghost traces are large and can be recreated; each Ghost store is already capped at 512 Ki characters. They stay in browser storage. The existing race-progress export does **not** include them, and there is no import button for them. If users later need them across devices, first define a separate versioned export/import format with validation and a size limit; only add cloud sync after measuring demand and Spark usage. This does not affect cloud restoration of paint **unlock eligibility**, which comes from synced stars.

## Owner handoff for the published-site check

The project branch rule requires an explicit request before merging or publishing. The owner can send: “請合併 `feature/firebase-cloud-save` 到 `main`，部署 Firestore 規則並發布 GitHub Pages。” The assistant can then run the release steps and report the deployed commit. Do not clear the only browser copy before the live site shows a successful cloud sync.

After publication:

1. Open `https://weskao.github.io/skyline-rush/` in Chrome. Open **Cloud save**, sign in with the intended Google account, and confirm the account name and “Race progress is saved to your Google account” (or the Traditional Chinese equivalent) plus a last-sync time. Export race progress as an optional extra copy.
2. In **Classic**, finish Coast in the top three so Neon unlocks. Wait for the cloud-saved message again; note the unlocked map, stars, best time and History result.
3. In Chrome DevTools, open **Application → Storage → Clear site data** for this site, then reload and sign in with the same Google account. Confirm Neon, stars, best time and History return. A fresh Chrome profile is a safer first dry run if there is old unsynced data in the original profile.
4. Open the same published URL on another device and on iPhone Safari. Sign in with the same account and confirm the same race results. Device preferences and Ghosts should remain local. Safari path for clearing only this site's data, if needed: **Settings → Apps → Safari → Advanced → Website Data → search for weskao.github.io → Delete**; menu names vary by iOS version.
5. Open the [Firestore Usage dashboard](https://console.firebase.google.com/project/skyline-rush-weskao/firestore/usage) while signed into the project owner account. Record stored data and today's document reads/writes; compare with the Spark limits above. Repeat after the real-device test. The assistant's Firebase MCP can confirm billing is disabled but does not expose this Usage dashboard's metrics.

If sign-in or restore fails, keep the original browser tab and exported JSON, then report the exact status text, device/browser, and whether the last-sync timestamp advanced. The website and the Firestore rules must both be published before testing deletion; the currently deployed rules do not yet allow it.
