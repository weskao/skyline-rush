# App icon and installation

The icon extends the game's forward-slant orange mark with a navy background,
warm highlights and cool speed trails. The regular icons have rounded corners;
the Apple touch icon and Android maskable icon have opaque square backgrounds
so the operating system can apply its own shape without a second inset border.
The primary mark stays inside the maskable icon's central safe circle.

## Install the website

After these assets are deployed over HTTPS:

- **iPhone / iPad:** open the site in Safari, then Share → Add to Home Screen.
- **Android:** open the site in Chrome, then the menu → Install app / Add to Home screen.
- **Windows:** open the site in Chrome or Edge, then use the install option in the address bar or browser menu.
- **macOS:** open the site in Safari (macOS Sonoma or newer), then File → Add to Dock. Chrome's install option also works.

Menu wording and the final icon mask depend on the browser and operating system.
An existing installation may cache its previous icon; remove and add it again
after deployment if needed. iOS also keeps the status-bar style an icon was
added with: icons added before v0.12.0 stay in `black-translucent` mode and keep
a 62 pt band at the bottom that only the page background can reach. Remove and
add those icons again to get the full screen. Installation requires a supported browser. This
change supplies online web-app installation metadata, not offline gameplay or
native app-store packages.

## In-game installation invitation

After entering the Home lobby, an eligible browser gets a dismissible Skyline Rush introduction; it waits for startup and other dialogs, and abandons the invitation if a race starts. The initial prompt contains the game icon, name, short benefit and just Cancel / Install. Install calls the secure, feature-detected `navigator.install()` without arguments from the actual click, or the retained one-shot `beforeinstallprompt`; the browser still controls consent. The existing manifest ID `./` remains unchanged at both root and Pages subpaths. Cancellation or denial never triggers another native prompt. If programmatic installation is unavailable, only then show the shortest browser guide: iPhone/iPad use Share → Add to Home Screen → Add, with Safari fallback; Mac Safari uses Add to Dock; Firefox Android uses menu → Install → Add; Firefox Windows 143+ (150+ Microsoft Store) uses its address-bar web app icon; Chromium browsers use their install menu where supported. Firefox macOS/Linux and older versions are directed to supported alternatives. The manual entry in Settings → Display stays available if the invitation was dismissed; a dismissal or browser-approved install/open action pauses automatic invitations for 72 hours (3 days), using a localStorage deadline independent of app version. A resolved Web Install API promise may mean an existing app opened; it does not prove a fresh installation. Installed mode and the native desktop package do not offer installation. The invitation does not add service-worker caching or promise offline gameplay.

Design follows [web.dev installation promotion](https://web.dev/articles/promote-install) (a dismissible, non-racing invitation with an explicit benefit), [MDN install UI](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Trigger_install_prompt), and [Apple's home-screen instructions](https://support.apple.com/guide/iphone/iphea86e5236/ios). The gaming-specific precedent is [GeForce NOW's iPhone/iPad setup](https://www.nvidia.com/en-us/geforce-now/faq/), which explains the three-step home-screen flow before play. Current platform references: [Chrome Web Install API](https://developer.chrome.com/docs/modern-web-guidance/guides/pwa/install-web-app), [Edge 158](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/release-notes/158), [Firefox Android](https://support.mozilla.org/en-US/kb/use-web-apps-firefox-android), [Firefox Windows](https://support.mozilla.org/en-US/kb/web-apps-firefox-windows), [WebKit home screen apps](https://webkit.org/blog/13878/). Browser menus vary; the game cannot complete OS installation itself.

## Assets

- `public/icons/app-icon.svg`: editable vector master and modern favicon.
- `public/icons/favicon-32.png`: PNG favicon fallback.
- `public/icons/apple-touch-icon.png`: 180 × 180 opaque Apple touch icon.
- `public/icons/icon-192.png` and `icon-512.png`: rounded regular app icons.
- `public/icons/icon-maskable-512.png`: opaque Android adaptive icon.
- `desktop/icon.icns`: macOS app icon, the rounded icon inside Apple's margin.
- `public/manifest.webmanifest`: app name, relative scope/start URL and icon declarations.

With dependencies and Chrome installed, regenerate the PNGs and the macOS icon using the project's
existing Playwright dependency; no additional image package is required:

```sh
node scripts/generate-icons.mjs
npm run test:browser -- tests/app-icon-browser.spec.js
```

Vite rewrites the HTML links for its configured base path. Manifest URLs are
relative to the manifest itself, including `id`, `start_url` and `scope`, so the
same files support both `/` and the GitHub Pages `/skyline-rush/` deployment.

Platform references: [MDN installability](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable),
[Apple touch icons](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html),
[WebKit web apps on Mac](https://webkit.org/blog/14445/webkit-features-in-safari-17-0/).
