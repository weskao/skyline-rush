import { test as base, expect, chromium } from '@playwright/test';
import { ciTimeout } from './ci.js';
import { initialDeviceVisuals, QUALITY_STORAGE_KEY } from '../../src/device-quality.ts';

// The app picks its first-launch graphics tier from the device (src/device-quality.js). CI's ubuntu-latest runner
// reports 4 cores and Chrome's 8 GiB memory cap, which selects Medium at 1440x900 and shows the downgrade notice;
// a faster dev machine gets High and never sees it. Pin every page to the CI profile so local runs match CI.
// A test can set deviceProfile to exercise another device without relying on init-script ordering.
export const CI_DEVICE = Object.freeze({ cores: 4, memoryGiB: 8 });
// CI_DEVICE alone picks Medium, which draws the full 3D look (HDRI, PBR road, scenery GLBs, wet mirror): on CI's software
// WebGL that doubled every spec's time and timed out 13 of 16 shards. Specs start with the settings a weak device gets
// (saved, so no downgrade notice); a spec about the look pins its tier, one about the automatic choice sets lowGraphics: false.
const LOW_VISUALS = initialDeviceVisuals({ device: { cores: 2 } }).settings;

// Lobby tests start in a tab that has already acknowledged the startup screen.
export const markStartupSeen = target => target.addInitScript(() => {
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    sessionStorage.setItem('skyline-rush-startup-skip', '1');
  }
});

export const test = base.extend({
  startupSeen: [true, { option: true }],
  cinematicSeen: [true, { option: true }],
  guideSeen: [true, { option: true }],
  keepAcquisitionOpen: [false, { option: true }],
  page: async ({ page, keepAcquisitionOpen }, use) => {
    // Existing flows exercise the real results/Garage controls after accepting any earned rewards.
    // The acquisition suite opts out to assert the modal's behavior and focus directly.
    if (!keepAcquisitionOpen) await page.addLocatorHandler(page.locator('#acquisition-reveal[open]'), async reveal => {
      await reveal.locator('.acquisition-continue').click();
    });
    await use(page);
  },
  // A player with no What's New record gets the notes on load; mark them read so other specs start clean.
  whatsNewSeen: ['999.0.0', { option: true }],
  lowGraphics: [true, { option: true }],
  deviceProfile: [CI_DEVICE, { option: true }],
  context: async ({ context, startupSeen, cinematicSeen, guideSeen, whatsNewSeen, lowGraphics, deviceProfile }, use) => {
    if (startupSeen) await markStartupSeen(context);
    if (cinematicSeen) await context.addInitScript(() => localStorage.setItem('skyline-rush-opening-v1', '1'));
    if (guideSeen) await context.addInitScript(() => localStorage.setItem('skyline-rush-guide-seen', '1'));
    if (whatsNewSeen) await context.addInitScript(seen => localStorage.setItem('skyline-rush-whats-new-seen-v1', seen), whatsNewSeen);
    // Only when unset: a reload keeps a tier the spec chose in Settings, and page scripts that seed one run after this.
    if (lowGraphics) await context.addInitScript(([key, visuals]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, visuals);
    }, [QUALITY_STORAGE_KEY, JSON.stringify(LOW_VISUALS)]);
    await context.addInitScript(({ cores, memoryGiB }) => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => cores });
      Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => memoryGiB });
    }, deviceProfile);
    await use(context);
    // A test that ends mid-navigation leaves a route.fetch() in flight; closing the context disposes its response.
    for (const page of context.pages()) await page.unrouteAll({ behavior: 'ignoreErrors' });
    await context.unrouteAll({ behavior: 'ignoreErrors' });
  },
});

// page.goto resolves before the dynamic main.js import attaches the key listener, so a key pressed at once is lost.
// vfx-ui stamps data-vfx-quality on body while main.js evaluates, after createControls has subscribed; data-phase=ready
// marks Home's scene and controls. Wait for both before reading or sending input.
export const waitForHome = async page => {
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', /./);
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
};

// `data-phase="ready"` lands before the first frame: #world stays visibility:hidden (data-frame-loading, src/world.js)
// until it paints, and is hit-testable only then. A mouse press or elementFromPoint on the preview before that hits #app.
export const waitForWorldFrame = page => expect(page.locator('#world')).not.toHaveAttribute('data-frame-loading', /.*/);

export const gotoHome = async (page, url = '/') => {
  await page.goto(url);
  await waitForHome(page);
};

// COUNTDOWN includes scenery/GLB warmup. Do not spend the digit budget in
// that loading hold, and do not short-circuit any part of the actual start.
export const waitForRaceRunning = async (page, racing = 'RACING', sceneryTimeout = 15_000) => {
  const status = page.locator('#race-status');
  await expect(page.locator('body')).toHaveAttribute('data-phase', /^(countdown|racing)$/, { timeout: ciTimeout(15_000) });
  await expect(page.locator('#countdown')).not.toHaveAttribute('data-step', 'loading', { timeout: ciTimeout(sceneryTimeout) });
  await expect(status).toHaveText(racing, { timeout: ciTimeout(12_000) });
};

// Overlays enter with a transform (Garage/history `history-in` translateX 22px; pause and results `.overlay-content`
// translateY 12px / translateX 48px). A rect read mid-entry is shifted and goes through float32 transform math: a 144 px
// thumbnail measured 144.00001526 and a 44 px button 43.99998474. Resolves once the element is visible and every finite
// animation on it and its ancestors has finished; measure anything inside an overlay only after this.
// Reloads as a locked-down browser that throws on every storage call from the first script on. sessionStorage is
// blocked too, so the tab's startup-skip flag is unreadable and the player passes the startup screen by hand.
export const reloadWithBlockedStorage = async page => {
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem'])
      Storage.prototype[method] = () => { throw new DOMException('blocked', 'SecurityError'); };
  });
  await page.reload();
  await page.locator('#startup-enter').click();
  // data-phase is already ready: game keys (F2, Enter) count only once the startup screen has finished leaving.
  await expect(page.locator('#startup')).toBeHidden();
  await waitForHome(page);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
};

// A phone gives the brand's corner to the rank while driving: Pause brings the brand, the way home, back.
export const tapBrand = async page => {
  const brand = page.locator('.brand');
  if (!await brand.isVisible()) await page.locator('#pause-button').click();
  await brand.click();
};

export const settled = async locator => {
  await expect(locator).toBeVisible();
  await locator.evaluate(el => Promise.all(document.getAnimations().filter(animation => {
    const target = animation.effect?.target;
    return target?.contains(el) && animation.effect.getComputedTiming().endTime !== Infinity;
  }).map(animation => animation.finished.catch(() => {}))));
};

export const openGarage = async (page, action = 'click') => {
  await page.locator('#garage-button')[action]();
  await settled(page.locator('#garage-screen'));
};

export { expect, chromium };
