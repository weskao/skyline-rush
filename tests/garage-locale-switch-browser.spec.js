import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { openSettingsSection } from './helpers/settings-browser.js';

// Switching language in Settings and reopening the Garage must not leave
// English car names, prices, states or accessible names behind.
for (const [width, height, touch] of [[390, 844, true], [844, 390, true], [1440, 900, false]]) {
  test.describe(`Garage after a Settings language switch at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'en-US', reducedMotion: 'reduce' });
    test('reopened Garage and Trial Shop speak only Traditional Chinese', async ({ page }) => {
      test.setTimeout(ciTimeout(120_000));
      await gotoHome(page);
      await openGarage(page);
      const garage = page.locator('#garage-screen');
      const widebody = garage.locator('.garage-car-options [data-car="cyan-widebody-gt"]');
      await expect(widebody).toContainText('Cyan Widebody GT');
      await garage.locator('#garage-close').click();
      await expect(garage).toBeHidden();

      await openSettingsSection(page, 'language');
      await page.locator('#settings-language').getByRole('combobox').click();
      await page.getByRole('option', { name: '繁體中文', exact: true }).click();
      await page.locator('#settings-close').click();

      await openGarage(page);
      await expect(widebody).toContainText('蒼鋒 GT');
      await expect(widebody).toHaveAccessibleName(/蒼鋒 GT/);
      const name = widebody.locator('.garage-car-name');
      expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1),
        'the long name wraps inside its card instead of being cut').toBe(true);
      await expect(garage.locator('[data-garage-section="cars"]')).toHaveAccessibleName('車款');

      await openGarageSection(page, 'store');
      const offer = garage.locator('[data-demo-offer="thruster-ion"]');
      await expect(offer).toContainText('25');
      const english = /\b(Demo points|Redeem|Trial|Need|Locked|Widebody|Garage)\b/;
      for (const text of [await garage.innerText(), await offer.locator('.demo-item-preview').getAttribute('aria-label') ?? ''])
        expect(text).not.toMatch(english);
    });
  });
}
