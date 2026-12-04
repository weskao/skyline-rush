import { recordTrackId } from '../src/record-layout.ts';
import { selectLocale } from './helpers/locale-browser.js';
import { test, expect, settled, waitForHome } from './helpers/test.js';

test('the desktop gallery shows only the staged track’s actual Classic personal best', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(({ coast, neon }) => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
    localStorage.setItem('skyline-rush-best-tracks', JSON.stringify({ [coast]: 92.61, [neon]: 'not a time' }));
  }, { coast: recordTrackId('coast'), neon: recordTrackId('neon') });
  await page.goto('/');
  await waitForHome(page);
  const opener = page.locator('#lobby-tracks-toggle');
  const chooser = page.locator('#track-chooser');
  const record = chooser.locator('#track-choose-best');
  const confirm = chooser.locator('#track-choose-confirm');
  await opener.click();
  await expect(record).toBeVisible();
  await settled(chooser);
  const all = chooser.locator('[data-track-filter="all"]');
  const materials = await all.evaluate(button => {
    const rim = getComputedStyle(button, '::before'), face = getComputedStyle(button, '::after');
    const wash = getComputedStyle(button.closest('dialog'), '::backdrop');
    return { rim: rim.clipPath, face: face.backgroundImage, wash: wash.backgroundColor, height: button.getBoundingClientRect().height };
  });
  expect(materials.rim).toMatch(/^polygon/);
  expect(materials.face).toContain('linear-gradient');
  expect(materials.wash).toBe('rgba(7, 13, 24, 0.93)');
  expect(materials.height).toBeGreaterThanOrEqual(44);
  await expect(record.locator('small')).toHaveText('經典賽最佳');
  await expect(record.locator('time')).toHaveText('01:32.61');
  const [badge, cta] = await Promise.all([record.boundingBox(), confirm.boundingBox()]);
  expect(badge.x + badge.width).toBeLessThan(cta.x);
  expect(badge.y + badge.height).toBeLessThanOrEqual(cta.y + cta.height + 8);
  await page.screenshot({ path: info.outputPath('desktop-track-record-zh.png'), animations: 'disabled', scale: 'css' });
  await chooser.locator('[data-track="neon"]').click();
  await expect(record).toBeHidden();
  await expect(chooser.locator('[data-track="coast"]')).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await selectLocale(page, 'en');
  await opener.click();
  await expect(record.locator('small')).toHaveText('Classic best');
  await page.setViewportSize({ width: 430, height: 932 });
  await expect(record).toBeHidden();
  await expect(confirm).toBeInViewport();
});
