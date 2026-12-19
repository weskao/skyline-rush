import { openSettingsSection } from './helpers/settings-browser.js';
import { toggleSettingsSection } from './helpers/settings-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { test,expect,settled,waitForHome,waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

test('browser specs start at Low with no notice unless they opt out', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', 'low');
  await expect(page.locator('#performance-notice')).toBeHidden();
});

test.describe('automatic first-launch quality', () => {
test.use({ lowGraphics: false });

const constrained=page=>page.addInitScript(()=>{
  Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,get:()=>2});
  Object.defineProperty(navigator,'deviceMemory',{configurable:true,get:()=>2});
});

test('landscape language controls remain clickable while the quality notice is visible', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await constrained(page);
  await page.goto('/');
  await expect(page.locator('#performance-notice')).toBeVisible();
  await selectLocale(page, 'zh-TW');
  await expect(page.locator('#performance-notice-text')).toContainText('低');
  await expect(page.locator('#performance-notice summary')).toBeVisible();
  await page.locator('#performance-notice summary').click();
  await page.locator('#performance-notice-dismiss').click();
  await expect(page.locator('#performance-notice')).toBeHidden();
  await selectLocale(page, 'en');
  await expect(page.locator('#performance-notice')).toBeHidden();
});

test('first visit chooses Low for constrained device, explains it in either language, then never reopens',async({page})=>{
  await constrained(page);
  await page.goto('/');
  const banner=page.locator('#performance-notice');
  await expect(banner).toBeVisible();
  await expect(page.locator('[data-vfx="quality"]')).toHaveValue('low');
  await expect(page.locator('#performance-notice-text')).toContainText('Low');
  await selectLocale(page, 'zh-TW');
  await expect(page.locator('#performance-notice-text')).toContainText('低');
  await page.reload();
  await expect(banner).toBeHidden();
  await expect(page.locator('[data-vfx="quality"]')).toHaveValue('low');
});
// The decisions (saved manual High wins; a high-capability visitor keeps High) are tests/device-quality.test.js.
// The notice floats over the toolbar's panels (it once blocked every click in them on 4-core CI runners), so opening
// any panel puts it away: the reader is already in the settings it points to.
const panels = {
  audio: { open: page => page.locator('#settings-button').click(), control: page => page.getByRole('switch', { name: 'Sound effects' }) },
  controls: {
    async open(page) {
      // The downgrade notice can precede the first WebGL frame on a CPU runner.
      await waitForHome(page);
      await waitForWorldFrame(page);
      await openSettingsSection(page, 'driving');
    },
    control: page => page.locator('#controls-panel #assist-button'),
    async verify(page, control) {
      const previous = await control.getAttribute('aria-pressed');
      expect(previous).toMatch(/^(true|false)$/);
      await settled(control);
      await control.click({ timeout: ciTimeout(5000) });
      await expect(control).toHaveAttribute('aria-pressed', String(previous === 'false'));
    },
  },
  vfx: {
    async open(page) {
      // The lobby fixture skips Startup, so the notice can precede the first WebGL frame.
      await waitForHome(page);
      await waitForWorldFrame(page);
      await toggleSettingsSection(page, 'display');
    },
    control: page => page.getByRole('combobox', { name: 'Visual style' }),
    async verify(page, control) {
      const url = page.url();
      const list = page.getByRole('listbox', { name: 'Visual style' });
      await expect(control).toHaveAttribute('aria-expanded', 'false');
      await expect(list).toBeHidden();
      // The display section animates in after the downgrade notice is hidden. Let its motion
      // finish before spending the click budget; keep Playwright's real pointer checks.
      await settled(control);
      // This click opens an in-page popover, not a document navigation. Keep real pointer hit-testing
      // and wait for the visible outcome instead of Playwright's post-click navigation wait.
      await control.click({ noWaitAfter: true, timeout: ciTimeout(5000) });
      await expect(control).toHaveAttribute('aria-expanded', 'true');
      await expect(list).toBeVisible();
      await expect(page).toHaveURL(url);
    },
  },
};
for (const [name, panel] of Object.entries(panels)) {
  test(`opening the ${name} panel puts the downgrade notice away so its controls stay clickable`, async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 4 }));
    await page.goto('/');
    await expect(page.locator('#performance-notice')).toBeVisible();
    await panel.open(page);
    await expect(page.locator('#performance-notice')).toBeHidden();
    // The fixture skips Startup, so the settings control can appear before the first presented WebGL frame.
    await waitForHome(page);
    await waitForWorldFrame(page);
    const control = panel.control(page);
    if (panel.verify) await panel.verify(page, control);
    else await control.click({ timeout: ciTimeout(5000) });
  });
}
test('starting a race puts the downgrade notice away so it never covers the race view', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 4 }));
  // This spec is about the notice, not the optional grid film, which can hold the countdown past the
  // expect budget on a CPU-only runner. race-prelude-browser.spec.js covers the film path.
  await page.addInitScript(() => localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1'));
  await page.goto('/');
  await expect(page.locator('#performance-notice')).toBeVisible();
  await page.locator('#start-button').click();
  // The notice must already be gone while the first grid loads behind its cover.
  await expect(page.locator('#performance-notice')).toBeHidden();
  // A first launch at a non-Low tier loads the whole grid before the countdown; that load alone ran past
  // the default expect budget on CI (develop run 50430403903).
  await expect(page.locator('#countdown')).toBeVisible({ timeout: ciTimeout(45_000) });
  await expect(page.locator('#performance-notice')).toBeHidden();
});

for (const [label, url] of [['plain', '/'], ['legacy', '/?3d=1&look=3d&model=roadster']]) {
  test(`the saved Ultra tier displays on the ${label} URL`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', ultra: true })));
    await page.goto(url);
    const quality = page.locator('select[data-vfx="quality"]');
    await expect(quality.locator('option')).toHaveText(['Low', 'Medium', 'High', 'Ultra']);
    await expect(quality).toHaveValue('ultra');
    await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', 'ultra');
  });
}

test('Ultra is selectable, saved across reloads, and switching back to High clears it', async ({ page }) => {
  await page.goto('/');
  const quality = page.locator('select[data-vfx="quality"]');
  await expect(quality.locator('option')).toHaveText(['Low', 'Medium', 'High', 'Ultra']);
  await quality.selectOption('ultra', { force: true });
  await expect(quality).toHaveValue('ultra');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-vfx')))).toMatchObject({ quality: 'high', ultra: true });
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', 'ultra');
  await page.reload();
  await expect(page.locator('select[data-vfx="quality"]')).toHaveValue('ultra');
  await page.locator('select[data-vfx="quality"]').selectOption('high', { force: true });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-vfx')).ultra)).toBe(false);
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', 'high');
});

test('automatic graphics choice is a short disclosure with keyboard-accessible details', async ({ page }) => {
  await constrained(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const notice = page.locator('#performance-notice');
  const summary = notice.locator('summary');
  await expect(summary).toBeVisible();
  await page.locator('#settings-button').click({ trial: true, timeout: ciTimeout(3500) });
  await expect(notice.locator('#performance-notice-text')).toBeHidden();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(notice.locator('#performance-notice-text')).toBeVisible();
  await notice.locator('#performance-notice-dismiss').click();
  await expect(notice).toBeHidden();
});
});
