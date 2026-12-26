import { test, expect, gotoHome, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

async function nativeOffer(page, outcome = 'accepted') {
  await page.evaluate(outcome => {
    window.__installCalls = 0;
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    Object.defineProperties(offer, {
      prompt: { value: async () => { window.__installCalls++; } },
      userChoice: { value: Promise.resolve({ outcome }) },
    });
    window.dispatchEvent(offer);
  }, outcome);
}
async function openSettingsInstall(page) {
  await page.locator('#settings-button').click();
  await page.locator('[data-settings-section="display"]').click();
  await page.locator('#install-settings-button').click();
  const dialog = page.locator('#pwa-install-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('button')).toHaveCount(2);
  await expect(dialog.locator('.install-guide')).toHaveCount(0);
}
async function checkLayout(page) {
  const dialog = page.locator('#pwa-install-dialog');
  const rect = await dialog.boundingBox(), view = page.viewportSize();
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(view.width + 1);
  expect(rect.y + rect.height).toBeLessThanOrEqual(view.height + 1);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  for (const button of await dialog.locator('button').all()) {
    const box = await button.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.y).toBeGreaterThanOrEqual(rect.y);
    expect(box.y + box.height).toBeLessThanOrEqual(rect.y + rect.height + 1);
    await expect(button).toBeEnabled();
  }
}
test.beforeEach(async ({ page }) => {
  // These exercise the retained event and manual guide regardless of the test runner's Chromium version.
  await page.addInitScript(() => Object.defineProperty(navigator, 'install', { configurable: true, value: undefined }));
});
test('native event waits for lobby and calls the browser once on explicit install', async ({ page }) => {
  await gotoHome(page);
  await nativeOffer(page);
  await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
  await openSettingsInstall(page);
  await checkLayout(page);
  expect(await page.evaluate(() => window.__installCalls)).toBe(0);
  await page.locator('#pwa-install-dialog .install-primary').click();
  await expect.poll(() => page.evaluate(() => window.__installCalls)).toBe(1);
  await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
  await expect(page.locator('#install-settings-button')).toHaveCount(0);
});

test('dismissal does not reopen automatically and the manual entry remains reachable', async ({ page }) => {
  await gotoHome(page);
  await nativeOffer(page);
  await openSettingsInstall(page);
  await page.locator('#pwa-install-dialog .install-later').click();
  await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
  expect(await page.evaluate(() => Number(localStorage.getItem('skyline-rush-install-dismissed-until')) > Date.now())).toBe(true);
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-button [data-install-hint]')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('skyline-install-lobby-entered')));
  await page.waitForTimeout(3500); // cross the deliberate automatic invitation grace period
  await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
  await openSettingsInstall(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pwa-install-dialog')).toBeVisible();
  await expect(page.locator('#pwa-install-dialog .install-later')).toBeFocused();
  await page.locator('#pwa-install-dialog .install-later').click();
  await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
  await expect(page.locator('#settings-panel')).toBeVisible();
});

test.describe('first visit without blocking play', () => {
  test.use({ startupSeen: false, whatsNewSeen: null });
  for (const [width, height] of [[1440, 900], [320, 568], [844, 390]]) {
    test.describe(`${width}x${height}`, () => {
      test.use({ viewport: { width, height }, hasTouch: width < 1000 });
      test("installation discovery never intercepts Home or What's New", async ({ page }) => {
        const activate = (locator, options) => width < 1000 ? locator.tap(options) : locator.click(options);
        await page.addInitScript(() => {
          localStorage.setItem('skyline-rush-music', 'off');
          window.addEventListener('skyline-install-lobby-entered', () => { window.__lobbyEntered = true; });
        });
        await page.goto('/');
        await activate(page.locator('#startup-enter'));
        await waitForHome(page);
        // Unread notes open by themselves only once package.json carries their version; the app decides just before this event.
        await page.waitForFunction(() => window.__lobbyEntered);
        await nativeOffer(page);
        const notes = page.locator('#whats-new-screen');
        if (await notes.isVisible()) await activate(page.locator('#release-continue'));
        const start = page.locator('#start-button');
        await expect(start).toBeVisible();
        await start.focus();
        await page.waitForTimeout(4000); // cross the former 3-second auto-modal timer
        await expect(start).toBeFocused();
        await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
        expect(await page.evaluate(() => window.__installCalls)).toBe(0);
        // These are ordinary clicks, not forced or synthetic clicks.
        await activate(page.locator('#whats-new-open'), { timeout: ciTimeout(5000) });
        await expect(notes).toBeVisible();
        const hint = page.locator('#settings-button [data-install-hint]');
        await expect(hint).toBeHidden();
        await activate(page.locator('#release-continue'));
        await expect(notes).toBeHidden();
        await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
        await expect(hint).toBeVisible();
        // The badge stays inside the original control and cannot intercept hit testing.
        const settings = page.locator('#settings-button');
        const [face, marker] = await Promise.all([settings.boundingBox(), hint.boundingBox()]);
        expect(marker.x).toBeGreaterThanOrEqual(face.x);
        expect(marker.y).toBeGreaterThanOrEqual(face.y);
        expect(marker.x + marker.width).toBeLessThanOrEqual(face.x + face.width + 1);
        expect(marker.y + marker.height).toBeLessThanOrEqual(face.y + face.height + 1);
        await expect(hint).toHaveCSS('pointer-events', 'none');
        await activate(page.locator('#lobby-tracks-toggle'));
        await expect(page.locator('#track-chooser')).toBeVisible();
        await expect(hint).toBeHidden();
      });
    });
  }
});

test.describe('iPhone guidance', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', hasTouch: true, viewport: { width: 390, height: 844 } });
  test('localized initial prompt has two actions; home-screen steps appear only after install', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      // Chromium emulates the iPhone UA, not WebKit's installation capabilities.
      window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); event.stopImmediatePropagation(); }, { capture: true });
    });
    await gotoHome(page);
    await openSettingsInstall(page);
    for (const [width, height] of [[390, 844], [320, 568], [844, 390], [568, 320]]) {
      await page.setViewportSize({ width, height });
      await checkLayout(page);
    }
    await page.locator('#pwa-install-dialog .install-primary').click();
    await expect(page.locator('#pwa-install-dialog')).toContainText('加入主畫面');
    await checkLayout(page);
    await page.locator('#pwa-install-dialog .install-primary').click();
    await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
  });
});

test('a late native offer replaces open manual instructions and requires another deliberate click', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'install', { configurable: true, value: undefined });
    // Suppress genuine Chromium offers until the test dispatches its own retained event.
    window.addEventListener('beforeinstallprompt', event => {
      if (event.isTrusted) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, { capture: true });
  });
  await gotoHome(page);
  await openSettingsInstall(page);
  const dialog = page.locator('#pwa-install-dialog');
  await expect(dialog.locator('.install-primary')).toHaveText('How to install');
  await dialog.locator('.install-primary').click();
  await expect(dialog.locator('.install-guide')).toBeVisible();
  await nativeOffer(page);
  await expect(dialog.locator('.install-guide')).toHaveCount(0);
  await expect(dialog.locator('.install-primary')).toHaveText('Install');
  expect(await page.evaluate(() => window.__installCalls)).toBe(0);
  await dialog.locator('.install-primary').click();
  await expect.poll(() => page.evaluate(() => window.__installCalls)).toBe(1);
  await expect(dialog).not.toBeVisible();
});


test('native cancellation keeps the game dialog open until explicit Cancel and permits reopening', async ({ page }) => {
  await page.addInitScript(() => window.addEventListener('beforeinstallprompt', event => {
    if (event.isTrusted) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, { capture: true }));
  await gotoHome(page);
  await nativeOffer(page, 'dismissed');
  await openSettingsInstall(page);
  const dialog = page.locator('#pwa-install-dialog');
  await dialog.locator('.install-primary').click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.install-primary')).toHaveText('How to install');
  expect(await page.evaluate(() => localStorage.getItem('skyline-rush-install-dismissed-until'))).toBeNull();
  expect(await page.evaluate(() => window.__installCalls)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.locator('.install-later').click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#install-settings-button')).toBeFocused();
  await page.locator('#install-settings-button').click();
  await expect(dialog).toBeVisible();
  await nativeOffer(page);
  await expect(dialog.locator('.install-primary')).toHaveText('Install');
  await dialog.locator('.install-primary').click();
  await expect(dialog).not.toBeVisible();
});

test('manual install entry remains available as explicit dismissals progress through 3, 7 and 30 days', async ({ page }) => {
  await gotoHome(page);
  for (const days of [3, 7, 30, 30]) {
    await openSettingsInstall(page);
    const before = Date.now();
    await page.locator('#pwa-install-dialog .install-later').click();
    const expiry = await page.evaluate(() => Number(localStorage.getItem('skyline-rush-install-dismissed-until')));
    expect(expiry).toBeGreaterThanOrEqual(before + days * 86400000);
    expect(expiry).toBeLessThanOrEqual(Date.now() + days * 86400000);
    await page.reload();
    await waitForHome(page);
    await expect(page.locator('#pwa-install-dialog')).not.toBeVisible();
    await expect(page.locator('#settings-button [data-install-hint]')).toHaveCount(0);
  }
});
