import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, openGarage, test } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test.describe(`Garage section language at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, locale: 'zh-TW', reducedMotion: 'reduce' });
    test('Garage labels are Chinese in the header and across all six tabs', async ({ page }) => {
      await gotoHome(page);
      await openGarage(page);
      const garage = page.locator('#garage-screen');
      await expect(garage.locator('.garage-studio-brand span')).toHaveText('01 / 賽車工作室', { timeout: ciTimeout(3_000) });
      await expect(garage.locator('.garage-showroom-brief > span')).toHaveText('車輛工坊 / 01');
      for (const [section, label] of Object.entries({
        cars: '專屬車位 / 01', paints: '車漆工坊 / 02', effects: '特效工坊 / 03',
        missions: '賽事後勤 / 04', store: '試玩展區 / 05', collection: '收藏庫 / 06',
      })) {
        if (section !== 'cars') await openGarageSection(page, section);
        await expect(garage.locator('.garage-studio-heading > span')).toHaveText(label);
      }
      await openGarageSection(page, 'cars');
      await garage.locator('#garage-studio-open').click();
      await expect(garage.locator('.garage-studio-heading > span')).toHaveText('工作室 / 檢視');
    });
  });
}
