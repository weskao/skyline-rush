import { openGarage, test, expect } from './helpers/test.js';
import { openGarageSection } from './helpers/garage-browser.js';
import { selectLocale } from './helpers/locale-browser.js';

test('Garage Studio updates its title, showroom and Paint Lab labels after a live locale switch', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const garage = page.locator('#garage-screen');
  const brand = garage.locator('.garage-studio-brand span');
  const showroom = garage.locator('.garage-showroom-brief > span');
  const chapter = garage.locator('.garage-studio-heading > span');
  await openGarage(page);
  await expect(brand).toHaveText('01 / SKYLINE STUDIO');
  await expect(showroom).toHaveText('ATELIER / 01');
  await expect(chapter).toHaveText('PRIVATE BAY / 01');
  await openGarageSection(page, 'paints');
  await expect(chapter).toHaveText('PAINT LAB / 02');
  await openGarageSection(page, 'cars');
  await garage.locator('#garage-close').click();
  await selectLocale(page, 'zh-TW');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await openGarage(page);
  await expect(brand).toHaveText('01 / 賽車工作室');
  await expect(showroom).toHaveText('車輛工坊 / 01');
  await expect(chapter).toHaveText('專屬車位 / 01');
  await openGarageSection(page, 'paints');
  await expect(chapter).toHaveText('車漆工坊 / 02');
});
