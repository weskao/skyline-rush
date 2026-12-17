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
      await expect(garage.locator('.garage-showroom-brief > span')).toHaveText('展示區 / 01');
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

test.describe('shared Studio masthead at 1187×650', () => {
  test.use({ viewport: { width: 1187, height: 650 }, locale: 'zh-TW', reducedMotion: 'reduce' });

  test('the larger wordmark stays the same size across Garage, Effects, Collection and Trial Store', async ({ page }) => {
    await gotoHome(page);
    await openGarage(page);
    const screen = page.locator('#garage-screen');
    const logo = screen.locator('.garage-studio-brand img');
    const title = screen.locator('.garage-studio-brand span');
    await expect(title).toHaveText('01 / 賽車工作室');
    await expect(logo).toHaveJSProperty('complete', true);
    const size = async () => {
      const rect = await logo.boundingBox();
      return { width: rect.width, height: rect.height };
    };
    const start = await size();
    expect(start.width).toBeGreaterThanOrEqual(205);
    expect(start.height).toBeGreaterThanOrEqual(21);
    for (const section of ['effects', 'collection', 'store']) {
      await openGarageSection(page, section);
      await expect.poll(size).toEqual(start);
      await expect(screen.locator('#garage-close')).toBeInViewport({ ratio: 1 });
    }
    await page.screenshot({ path: test.info().outputPath('garage-shared-masthead.png'), scale: 'css' });
  });
});
