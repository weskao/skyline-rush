---
paths:
  - "src/pwa-install*.ts"
  - "src/InstallPrompt.vue"
  - "src/startup-entry.ts"
  - "src/SettingsPanel.vue"
  - "index.html"
  - "public/manifest.webmanifest"
  - "public/icons/**"
  - "tests/pwa-install*"
---

# Web app installation

- Keep the existing relative manifest ID, start URL, scope, regular/maskable icons and Apple touch icon; test both root and subpath deployments. Use the game's own game icon and branded, localized, dismissible introduction. Keep the initial invitation to the game icon, name, one short benefit, Cancel and Install only with direct capability; otherwise label the primary action How to install (localized). Install directly invokes feature-detected secure `navigator.install()` (same-origin linked manifest ID, no arguments), otherwise a retained single-use `beforeinstallprompt`, inside the trusted click before any await. Only the browser opens its system confirmation; never bypass consent or retry a second prompt after AbortError/denial. If the modern API fails for a reason other than denial, disable it for this visit and retain a pending legacy event for the next deliberate tap, not an automatic retry. A later native event replaces open manual guidance with the direct Install action without opening the system prompt by itself. If neither API can install, show concise browser-specific guidance only after How to install: iOS Share / Add to Home Screen, Safari macOS Add to Dock, Firefox Android menu / Install / Add, supported Firefox Windows address-bar app icon, and compatible Chromium browser menu. Explain unsupported versions and browser alternatives. Never imply unattended installation, native App Store distribution, offline gameplay or unsupported capability.
- Make first-visit discovery nonblocking: after startup, indicate an available install action on the existing Settings face and Display tab without changing their dimensions, focus or hit targets; mandatory track updates and What’s New take precedence. Never automatically open an inerting install dialog on a timer or mask its interception in browser tests. Open the branded floating dialog only after a deliberate Settings install action (no reserved row, geometry change or reflow); keep background controls inert while open, restore focus on close, and keep the underlying game UI unchanged.
- Offer only in a settled Home lobby, never during loading, cinematics, dialogs or racing. Suppress in an installed display mode or native desktop shell. Remember dismissals and browser-approved install/open actions for 72 hours (3 days) using a version-independent localStorage deadline, keep a discoverable manual entry, and never auto-repeat after a decline in the same visit. Browser-level cancellation leaves the game dialog open with no new cooldown; a consumed single-use event cannot be retried. Only an explicit game-dialog Cancel (or Done after guidance) or successful installation closes it, not Escape/backdrop. The Settings entry is independent of the cooldown. A resolved Web Install API action may open an existing app, so never claim a fresh install.
- Support all locale strings, keyboard and touch, ≥44px controls, safe areas, portrait/short landscape, desktop, enlarged text, forced colors and reduced motion. Use genuine rendered screenshots and test success/decline/dismiss/unsupported states. Browser emulation or a synthetic install event does not prove installation on physical iOS/Android; verify actual home-screen launch separately.
