import { test, expect, gotoHome, openGarage } from './helpers/test.js';

const picker = '#garage-screen';
const riftfinUnlock = { coast: 3, neon: 3, canyon: 3, aurora: 3 };

for (const { width, height, touch } of [
  { width: 1440, height: 900, touch: false },
  { width: 390, height: 844, touch: true },
  { width: 844, height: 390, touch: true },
]) {
  test.describe(`Riftfin star gate at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, locale: 'zh-TW', hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });

    test('Garage and Inspect swap the cards and keep preview separate from equipping', async ({ page }, info) => {
      const action = touch ? 'tap' : 'click';
      await page.addInitScript(stars => {
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: false }));
        if (!localStorage.getItem('skyline-rush-stars')) localStorage.setItem('skyline-rush-stars', JSON.stringify(stars));
      }, { ...riftfinUnlock, aurora: 2 });
      await gotoHome(page);
      await openGarage(page, action);
      const garage = page.locator(picker);
      const order = () => garage.locator('.garage-car-options > button[data-car]').evaluateAll(cards =>
        cards.slice(0, 4).map(button => button.dataset.car));
      const expected = ['roadster', 'riftfin-t2', 'crimson-gt', 'cyan-widebody-gt'];
      await expect.poll(order).toEqual(expected);
      const riftfin = garage.locator('.garage-car-options [data-car="riftfin-t2"]');
      await expect(riftfin).toHaveAttribute('data-car-access', 'locked');
      await expect(garage.locator('[data-trial-car="riftfin-t2"]')).toContainText(/11[^0-9]+12/);
      await expect(garage.locator('[data-car-trial="riftfin-t2"]')).toHaveCount(0);
      await expect(garage.locator('.starter-premiere-actions button')).toHaveCount(1);
      await riftfin[action]();
      await expect(riftfin).toHaveAttribute('data-car-preview', 'true');
      await expect(garage.locator('.garage-car-options [data-car="roadster"]')).toHaveAttribute('data-car-equipped', 'true');

      await garage.locator('#garage-studio-open')[action]();
      await expect(garage).toHaveAttribute('data-page', 'studio');
      await expect.poll(order).toEqual(expected);
      if (process.env.RIFTFIN_GARAGE_SHOTS)
        await page.screenshot({ path: info.outputPath(`riftfin-inspect-${width}x${height}.png`), scale: 'css' });

      await page.evaluate(stars => localStorage.setItem('skyline-rush-stars', JSON.stringify(stars)), riftfinUnlock);
      await gotoHome(page);
      await openGarage(page, action);
      await expect(riftfin).toHaveAttribute('data-car-access', 'owned');
      await expect(riftfin).toHaveAttribute('data-car-equipped', 'false');
      await expect(garage.locator('.starter-premiere-actions button')).toHaveCount(2);
      await riftfin[action]();
      await expect(riftfin).toHaveAttribute('data-car-equipped', 'true');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skyline-rush-car')))).toBe('riftfin-t2');
    });
  });
}
