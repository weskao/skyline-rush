<p align="center">
  <img src="public/icons/icon-512.png" alt="Skyline Rush App Icon" width="200" height="200" />
</p>

<h1 align="center">Skyline Rush</h1>

<p align="center"><em><strong>Fly a rocket-boosted sports car over traffic, outdrive AI rivals and chase records on coastal, neon-city and mountain tracks, right in your browser.</strong></em></p>

<p align="center">
  <a href="https://skyline-rush-prod.vercel.app/"><strong>Play Skyline Rush</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-Web%20%C2%B7%20PWA-lightgrey" alt="Web · PWA">
  <img src="https://img.shields.io/badge/Three.js-0.186-000000?logo=threedotjs&amp;logoColor=white" alt="Three.js 0.186">
  <img src="https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&amp;logoColor=white" alt="Vue 3">
  <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&amp;logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/languages-English%20%2F%20%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-64748b" alt="English / 繁體中文">
</p>

<p align="center">
  <img src="public/og-image.jpeg" alt="Skyline Rush social preview: a white sports car speeding along a glowing highway toward a futuristic city skyline at dusk" width="800" />
</p>

---

**English** · [繁體中文](README.zh-TW.md)

A single-player 3D arcade racer where the road is only half the adventure. Race AI rivals, drift through corners, boost past traffic and fly over obstacles in a rocket-powered sports car. Play directly in your desktop or mobile browser.

![Skyline Rush gameplay across different tracks](artifacts/readme-tracks.jpeg)

[Desktop gameplay video](https://github.com/user-attachments/assets/ec0ffa92-5269-494c-bcbc-831759207046) · [Mobile gameplay video (emulated)](https://github.com/user-attachments/assets/1138325a-f4e8-4b7f-a426-0c39d70bebaf)

## Highlights

- **Drive, boost and fly:** use shared thruster charge for FLY and BOOST, collect energy pickups and rings, and earn NITRO through skillful driving.
- **Explore varied tracks:** coastal highways, neon cities, mountain roads and World Tour routes, with aerial shortcuts, weather and track-specific challenges.
- **Progress and personalize:** unlock tracks and Garage cars and paints, including the Roadster and Crimson GT; chase medals, daily challenges, personal records and Ghosts.
- **Make it yours:** adjustable graphics, audio and touch controls, remappable driving keys, an interactive driving tutorial, Photo Studio and English / Traditional Chinese.
- **Play as a guest:** progress is saved locally; optional Google sign-in enables Firebase cloud saves.

The development checkout may differ from the published game. Coming Soon tracks and Garage previews are not guaranteed to be available in the public build.

## Game modes

| Mode | What to do |
| --- | --- |
| Classic Race | Race AI rivals and unlock Career tracks. |
| Custom Race | Set your own rivals, difficulty, traffic and item rules. |
| Free Drive | Explore unlocked routes without racing for position. |
| Time Attack | Beat your best time or try a clean run. |
| Obstacle Run | Dodge hazards along the route. |
| Checkpoint Rush | Reach every gate and finish before time runs out. |
| Championship Cup | Compete across multiple tracks for points. |
| Stunt Attack | Chain tricks for a high score. |
| Elimination | Avoid last place and be the last driver standing. |
| Endless Highway | Survive traffic and set a distance record. |
| Circuit Race | Race multiple laps on Harbor Circuit. |

Event Lab Lite also lets you edit, import and export local obstacle and pickup layouts.

## Controls

| Action | Default keyboard |
| --- | --- |
| Accelerate / brake | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Fly / land | Hold / release Space |
| Boost | Hold Shift |
| NITRO | E / X |
| Drift | S + A / D at speed |
| Use item (where enabled) | Q |
| Pause / resume | Esc / P |
| Change camera / mute | C / M |
| Toggle AUTO | F2 |

On phones and tablets, use the on-screen controls in portrait or landscape. AUTO handles acceleration; the Controls panel lets you customize the touch layout and driving controls.

## Development

Built with Vue 3, TypeScript, JavaScript, Vite, Three.js, Web Audio and Firebase. Requires Node.js 22.12+, the pnpm version pinned in [package.json](package.json), Java 21+ for Firebase emulators, and a WebGL 2-capable browser.

```sh
git clone https://github.com/weskao/skyline-rush.git
cd skyline-rush
make setup
make dev
```

Open the URL printed by Vite. The Makefile starts local Auth and Firestore emulators for development.

| Command | Purpose |
| --- | --- |
| `make dev-unlocked` | Playtest race-ready tracks and Garage content locally. |
| `make phone` | Start a phone-accessible development server. |
| `make build` | Build the production site locally. |
| `make desktop-mac` | Build the macOS app and DMG on an Apple silicon Mac, then race in it. |
| `make verify` | Run the project's verification suite. |
| `make help` | List available development commands. |

More details: [Game design](docs/design.md) · [Cloud saves](docs/cloud-save.md) · [Verification](docs/verification.md) · [Release process](docs/release-process.md).

## What remains to be done

The game runs in the browser today, and `make desktop-mac` builds a macOS app for local use. These steps remain before the desktop version can ship on Steam:

- **macOS:** sign and notarize the app so it opens on other Macs, and decide whether to support Intel Macs.
- **Cloud saves on desktop:** sign in through the system browser. Until then the app keeps progress on the computer and offers backup files.
- **Windows:** build and test an x64 app, and add it to the desktop question that `/release` asks every time.
- **Steam features:** Steam Cloud, achievements, controller support, the overlay and Steam Deck checks.
- **Store page:** set up the Steamworks account, review the rights to names, vehicles, music and 3D models, declare AI-generated content, and prepare the store art, trailer and text.
- **Steam release:** upload both platforms with SteamPipe, test on a beta branch, pass Valve's review, then release.

The full checklist, with Steam's requirements and links, is in [TODO.md](TODO.md).

---

An unofficial fan project inspired by the Tesla Roadster concept; not affiliated with Tesla or SpaceX. The bundled Barlow Condensed font uses the [SIL Open Font License](public/fonts/OFL.txt). Third-party dependencies retain their respective licenses.
