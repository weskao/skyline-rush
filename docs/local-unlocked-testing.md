# Local all-unlocked preview

Run from the project root:

```sh
make dev-unlocked
# alias:
make test-unlocked
# Phone-accessible all-unlocked server (same access policy):
make phone-unlocked
# Remote feature worktree preview, if that branch contains the guard:
make dev-feature playable-frostbite-canyon
```

Open the **local URL** Vite prints (normally http://127.0.0.1:5173).

This special development-server configuration substitutes `src/access/dev-unlocked.ts`
for `src/access/production.ts` at Vite module resolution / transformation time.
The local preview makes every race-ready track and every car, paint, effect and wheel rim
in `CARS`, `PAINTS`, `GARAGE_SKINS` and `WHEEL_RIMS` available for testing. New catalog
entries use the same rules automatically. In the Garage, select a car or equip a paint
or effect. In the Demo Store, select an effect and choose **Equip for testing**. In either
the Garage's Wheel Rim Studio or the Demo Store's wheel collection, select a rim and
choose **Apply to this car**. These actions leave demo balances and inventory unchanged.

Test car, paint, effect and per-car rim selections live in memory for the current page.
They apply to the Garage, Home and race, then reset on reload. The unlocked server also
keeps its demo checkpoint in memory, separate from the device and cloud saves.

**Coming Soon / readiness gate:** A teaser image, animated 3D home scene or even a
registered race runtime is not proof that the full course is playable. Any ID in
`UPCOMING_TRACKS` defaults to `preview`; `development` also remains unenterable.
Only an explicitly reviewed `playable` entry in `upcomingReadiness()`, **and**
a resolvable `raceTrack(id)`, may START under `make dev-unlocked`,
`make test-unlocked`, `make phone-unlocked` or `make dev-feature` in a branch
containing this policy. Currently only Frostbite Canyon has that status.
All other Coming Soon cards stay disabled in all modes, even if a developer
registers their unfinished runtime. Never promote status based solely on artwork.

Normal `make dev`, `main` release builds and future release builds using this
policy show every `UPCOMING_TRACKS` card as **COMING SOON** with START disabled,
including Frostbite. Releasing a map requires a separate, reviewed promotion out
of the Coming Soon catalog after full CI and real gameplay acceptance.

It **does not** fabricate medals, daily leaderboards, personal-best times, NITRO
earnings, or extra features that have not been implemented. It does not write unlock
values to `localStorage`, so normal progression returns when you switch to `make`.
Existing genuine saved progress is preserved.

To preview one remote feature branch without checking it out in this working tree:

```sh
make dev-feature world-tour-landmark-boost-polish
```

The argument is the suffix after `feature/`. A `feature/` prefix on that argument is removed. The command fetches `origin/feature/<name>`,
creates `.claude/worktrees/<name>` when that worktree is not already present, fast-forwards
it, and serves that checkout with the same all-unlocked config. The URL is HTTPS on
localhost, normally https://127.0.0.1:5443. The certificate is self-signed for
`127.0.0.1`; the browser asks once before continuing. The server binds to localhost only. The feature launcher checks the selected
worktree's own `src/access/dev-unlocked.ts` and rejects runtime-only Coming
Soon hooks without a readiness check. A feature worktree uses **its own**
checked-out source, so branches not yet updated with the shared guard must be
migrated before their Coming Soon tracks can be tested as playable.

To run the standard application:

```sh
make
```

For production:

```sh
npm run build
# validates dist/ contains no dev-only unlock marker
```

The production Vite config always aliases to the normal progression implementation.
The alternate `vite.unlocked.config.js` explicitly refuses build and preview commands.
It binds to localhost by default. `make phone-unlocked` uses the phone launcher to expose
the dev server. GitHub Pages builds with the normal production configuration.

**Security boundary / future paid product:** This isolates developer testing code
from production bundles, but the **current game still stores unlock progression in
client-side localStorage** and uses browser-side checks. That is **not tamper-resistant**.
For paid content, add authenticated **server-side entitlements**, verify purchases on
the server, and deliver protected assets or session-specific rights only after server
authorization. Bundling minification, local flags, and client storage are not licensing
security controls.

**Independent releases:** Merging Frostbite and the five Stage 1 tracks into `develop` must not promote either group. Every ID still in `UPCOMING_TRACKS` is shown as COMING SOON and cannot START in production, including the dev-playable Frostbite. Each course needs its own release approval, content promotion, exact-HEAD CI and visual/gameplay acceptance. Do not rewrite existing release tags.

## Before a branch or release merge

The Frostbite playable-preview flag is **not** a release flag. To release any map,
separately remove it from `UPCOMING_TRACKS`, expose it through the approved
release race catalog and pass the race-flow and visual gates. Merely merging
a playable source branch into `develop` or `main` must never promote a card.

Run `tests/upcoming-unlock-access.test.js`, `tests/access-build.test.js`
and `tests/dev-feature.test.js`, plus desktop/mobile Coming Soon Browser tests,
`make verify`, and exact-HEAD full CI. Both normal `make dev` and production
builds must show all unreleased maps as COMING SOON and prevent START even with
stale unlocked storage. No pre-existing release tag is rewritten.
