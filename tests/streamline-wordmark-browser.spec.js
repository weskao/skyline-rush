import { expect, gotoHome, test, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const cases = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet portrait', width: 820, height: 1180, touch: true },
  { name: 'phone portrait', width: 390, height: 844, touch: true, stacked: true },
  { name: 'phone landscape', width: 844, height: 390, touch: true, stacked: false },
  { name: 'foldable cover', width: 360, height: 784, touch: true, stacked: true },
  { name: 'foldable with a hinge', width: 844, height: 390, touch: true, stacked: false, segments: [
    { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 },
  ] },
];
function activeMark(page) { return page.locator('a.brand:visible, a.intro-wordmark:visible'); }

async function assertArtwork(mark, variant) {
  const img = mark.locator('.brand-wordmark-art img');
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate(node => node.currentSrc)).toMatch(new RegExp(`/feature-assets/brand/skyline-rush-${variant}\\.svg$`));
  await expect.poll(() => img.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
  await expect(img).toBeInViewport({ ratio: .99 });
  await expect(mark.locator('.brand-wordmark-copy')).toBeHidden();
}

for (const { name, width, height, touch, stacked, segments } of cases) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch ?? false, isMobile: touch ?? false, reducedMotion: 'reduce' });
    test('paints the correct live corner mark without covering the toolbar or adding a lobby title', async ({ page }, info) => {
      test.setTimeout(ciTimeout(90_000));
      if (segments) await page.addInitScript(value => {
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: value } });
      }, segments);
      await gotoHome(page);
      if (segments) await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
      const mark = activeMark(page);
      await expect(mark).toHaveCount(1);
      await expect(mark).toHaveAccessibleName('Skyline Rush home');
      const inLobby = await mark.evaluate(node => node.classList.contains('intro-wordmark'));
      await assertArtwork(mark, (stacked ?? (inLobby && name === 'desktop')) ? 'stacked' : 'wide');
      const rect = await mark.boundingBox();
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThan(segments?.[0].width ?? width * .63);
      expect(rect.y + rect.height).toBeLessThanOrEqual(Math.min(116, height / 3));
      const settings = page.locator('#settings-button');
      const gear = await settings.boundingBox();
      expect(rect.x + rect.width <= gear.x || rect.y + rect.height <= gear.y).toBe(true);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('corner-wordmark.png'), scale: 'css' });
      if (name === 'phone portrait') {
        const origin = await page.evaluate(() => performance.timeOrigin);
        await mark.tap();
        await expect.poll(() => page.evaluate(() => performance.timeOrigin)).toBe(origin);
        await settings.tap();
        await expect(page.locator('#settings-panel')).toBeVisible();
        await page.locator('#settings-close').tap();
        await page.emulateMedia({ forcedColors: 'active' });
        await expect(mark.locator('.brand-wordmark-copy')).toBeVisible();
        await expect(mark.locator('.brand-wordmark-art img')).toBeHidden();
      }
    });
  });
}

test.describe('first visit', () => {
  test.use({ startupSeen: false, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('shares the same stacked artwork from early startup through entering Home', async ({ page }, info) => {
    test.setTimeout(ciTimeout(90_000));
    await page.goto('/', { waitUntil: 'commit' });
    const heading = page.getByRole('heading', { name: 'Skyline Rush', exact: true });
    await expect(heading).toBeVisible();
    const art = heading.locator('.startup-wordmark-art');
    await expect.poll(() => art.evaluate(node => node.complete && node.naturalWidth === 239)).toBe(true);
    await expect(page.locator('#app')).toHaveAttribute('inert', '');
    await expect(art).toBeInViewport({ ratio: .99 });
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath('startup-wordmark.png'), scale: 'css' });
    await waitForHome(page);
    await page.locator('#startup-enter').tap();
    await expect(page.locator('#startup')).toBeHidden();
    await expect(page.locator('#app')).not.toHaveAttribute('inert', '');
    await assertArtwork(activeMark(page), 'stacked');
  });
});

test('the real corner link retains visible, localized-safe lettering when both SVGs fail to load', async ({ page }) => {
  await page.route('**/feature-assets/brand/*.svg', route => route.abort('failed'));
  await gotoHome(page);
  const mark = activeMark(page);
  await expect(mark).toHaveCount(1);
  await expect(mark.locator('.brand-wordmark-copy')).toBeVisible();
  await expect(mark.locator('.brand-wordmark-art img')).toBeHidden();
  await expect(mark).toHaveAccessibleName('Skyline Rush home');
});

test.describe('compact desktop masthead without WebGL', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('the brand keeps its own hit area and Cloud Save opens', async ({ page }) => {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
      };
    });
    await gotoHome(page);
    const brand = page.locator('#intro .intro-wordmark');
    const cloud = page.locator('#cloud-open');
    await assertArtwork(brand, 'wide');
    await expect(cloud).toBeVisible();
    await expect.poll(async () => {
      const [b, c] = await Promise.all([brand.boundingBox(), cloud.boundingBox()]);
      return b && c ? c.x - b.x - b.width : -Infinity;
    }, { message: 'the brand ends before the Cloud Save button begins' }).toBeGreaterThanOrEqual(8);
    await brand.focus();
    await expect(brand).toBeFocused();
    await cloud.click();
    await expect(page.locator('#history-screen')).toBeVisible();
  });
});
