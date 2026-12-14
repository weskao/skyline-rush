import { test, expect, gotoHome, openGarage } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

const tabPaint = tab => tab.evaluate(el => {
  const light = el.querySelector('.garage-hud-tab-light');
  return {
    accent: getComputedStyle(el).getPropertyValue('--tab-accent').trim(),
    shape: getComputedStyle(el, '::before').clipPath,
    face: getComputedStyle(el).backgroundImage,
    glow: light ? getComputedStyle(light, '::after').opacity : null,
    underline: getComputedStyle(light, '::after').backgroundImage,
    rim: getComputedStyle(el, '::before').backgroundImage,
    press: getComputedStyle(el, '::before').transform,
    sweep: light ? getComputedStyle(light, '::before').opacity : null,
    duration: light ? getComputedStyle(light, '::before').transitionDuration : null,
  };
});

test('Garage tabs sweep on hover, stay put on press, and show the Project Hub cyan rim and warm underline', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
  await gotoHome(page);
  await page.evaluate(() => {
    document.body.classList.remove('vfx-comfort');
    document.body.dataset.vfxEnabled = 'true';
  });
  await openGarage(page);
  const nav = page.locator('.garage-section-nav');
  const cars = nav.locator('[data-garage-section="cars"]');
  const paints = nav.locator('[data-garage-section="paints"]');
  await expect.poll(async () => (await tabPaint(cars)).glow).toBe('1');
  const selected = await tabPaint(cars);
  expect(selected.accent).toBe('#7ce8ff');
  expect(selected.rim).toContain('rgb(25, 212, 248)');
  expect(selected.underline).toContain('rgb(255, 196, 125)');
  await expect(cars.locator('.garage-art-icon, .motorsport-art-icon, .collectible-icon').first()).toBeVisible();
  expect(await tabPaint(paints)).toMatchObject({ shape: /^polygon\(/, face: 'none', glow: '0' });
  const before = await paints.boundingBox();
  await paints.hover();
  await expect.poll(async () => (await tabPaint(paints)).sweep).toBe('1');
  expect((await tabPaint(paints)).duration).toMatch(/0\.24s/);
  await page.mouse.down();
  await expect.poll(async () => (await tabPaint(paints)).press).toBe('matrix(0.96, 0, 0, 0.96, 0, 0)');
  expect(await paints.boundingBox()).toEqual(before);
  await page.mouse.up();
  await expect(paints).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await tabPaint(paints)).glow).toBe('1');
  await expect.poll(async () => (await tabPaint(cars)).glow).toBe('0');
});

for (const [width, height, hasTouch, locale] of [
  [1440, 900, false, 'en-US'], [320, 568, true, 'en-US'], [390, 844, true, 'zh-TW'],
  [844, 390, true, 'en-US'], [820, 1180, true, 'en-US'],
]) {
  test.describe(`${width}×${height} ${locale}`, () => {
    test.use({ viewport: { width, height }, hasTouch, locale, reducedMotion: 'reduce' });
    test('trial shop shares the beveled controls and keeps every filter reachable', async ({ page }, info) => {
      await gotoHome(page);
      await openGarage(page);
      await openGarageSection(page, 'store');
      const filters = page.locator('.demo-filters');
      const buttons = filters.getByRole('button');
      const rims = filters.locator('[data-rim-open-store]');
      await expect(buttons).toHaveCount(7);
      await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
      expect((await tabPaint(buttons.first())).accent).toBe('#7ce8ff');
      const sizes = await buttons.evaluateAll(elements => {
        const rail = elements[0].parentElement;
        rail.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        return elements.map(el => {
          if (rail.scrollWidth > rail.clientWidth) rail.scrollLeft += el.getBoundingClientRect().left - rail.getBoundingClientRect().left;
          const { x, y, width, height } = el.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el.lastElementChild);
          const text = range.getBoundingClientRect();
          const light = el.querySelector('.garage-hud-tab-light');
          return {
            y,
            width,
            height,
            fits: text.x >= x + 1 && text.right <= x + width - 1 && text.y >= y && text.bottom <= y + height,
            reachable: el.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
            shape: getComputedStyle(el, '::before').clipPath,
            face: getComputedStyle(el).backgroundImage,
            duration: getComputedStyle(light, '::before').transitionDuration,
            lines: range.getClientRects().length,
            isThruster: el.dataset.demoFilter === 'thruster',
          };
        });
      });
      for (const size of sizes) {
        expect(size.width).toBeGreaterThanOrEqual(44);
        expect(size.height).toBeGreaterThanOrEqual(44);
        expect(size).toMatchObject({ fits: true, reachable: true, shape: /^polygon\(/, face: 'none', duration: '0s' });
        if (size.isThruster && locale === 'en-US') expect(size.lines).toBe(1);
      }
      if (width === 844) expect(new Set(sizes.map(size => size.y)).size).toBe(1);
      await rims.press('Space');
      await expect(rims).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-rim-panel="store"]')).toBeVisible();
      await expect(filters.locator('[aria-pressed="true"]')).toHaveCount(1);
      await buttons.first().click();
      await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-rim-panel="store"]')).toHaveCount(0);
      if (process.env.MOTORSPORT_VISUAL) await filters.screenshot({ path: info.outputPath('trial-shop-tabs.png'), scale: 'css' });
    });
  });
}
