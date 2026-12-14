import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { expect } from '@playwright/test';

test.describe.configure({ timeout: ciTimeout(90000) });

// The Garage picker gives the Riftfin T2 the same lock, star requirement, trial, expiry and focus behaviour as the GT.
const DAY = 86_400_000;
const COPY = {
  en: { name: 'Riftfin T2', gt: 'Vantaire GT', need: '0 / 24 Career stars', start: 'Start 24-hour test drive', until: /Test drive until/, ended: 'Test drive ended' },
  'zh-TW': { name: '裂鰭 T2', gt: '夜鋒 GT', need: '生涯星數 0 / 24', start: '開始 24 小時試駕', until: /試駕至/, ended: '試駕已結束' },
};

async function openCars(page, url, locale, storage = {}) {
  await page.addInitScript(([lang, extra]) => {
    for (const [key, value] of [['guide-seen', '1'], ['whats-new-seen-v1', '999.0.0'], ['tutorial-completed', '1'], ['music', 'off'], ['sound', 'off']]) localStorage.setItem(`skyline-rush-${key}`, JSON.stringify(value));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true, comfortable: false }));
    localStorage.setItem('skyline-rush-locale', lang);
    for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, JSON.stringify(value));
  }, [locale, storage]);
  await page.goto(url);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#garage-button').click();
  await expect(page.locator('#garage-screen .garage-cars')).toBeVisible();
}
const car = (page, id) => page.locator(`#garage-screen [data-car="${id}"]`);
const row = (page, id) => page.locator(`#garage-screen [data-trial-car="${id}"]`);

for (const [locale, copy] of Object.entries(COPY)) {
  test(`Riftfin T2 trial row, focus and expiry match the GT in ${locale}`, async ({ gameplayPage: page, gameplayURL }) => {
    await openCars(page, gameplayURL, locale);
    await expect(car(page, 'riftfin-t2')).toHaveAttribute('data-car-access', 'locked');
    await expect(car(page, 'riftfin-t2')).toHaveAccessibleName(copy.name);
    await expect(car(page, 'riftfin-t2')).toHaveAccessibleDescription(new RegExp(copy.need));
    await expect(row(page, 'riftfin-t2')).toContainText(copy.need);
    await car(page, 'riftfin-t2').click();
    await expect(car(page, 'riftfin-t2')).toHaveAttribute('aria-pressed', 'true');
    await expect(car(page, 'riftfin-t2')).toHaveAttribute('data-car-preview', 'true');
    await expect(car(page, 'roadster')).toHaveAttribute('aria-pressed', 'false');
    await expect(car(page, 'roadster')).toHaveAttribute('data-car-equipped', 'true');
    const start = page.locator('[data-car-trial="riftfin-t2"]');
    await expect(start).toHaveAccessibleName(`${copy.name} · ${copy.start}`);
    await expect(page.locator('[data-car-trial="crimson-gt"]')).toHaveAccessibleName(`${copy.gt} · ${copy.start}`);
    await start.click();
    await expect(car(page, 'riftfin-t2')).toBeFocused();
    await expect(car(page, 'riftfin-t2')).toHaveAttribute('aria-pressed', 'true');
    await expect(car(page, 'riftfin-t2')).toHaveAttribute('data-car-access', 'trial');
    await expect(row(page, 'riftfin-t2')).toContainText(copy.until);
    await expect(page.locator('[data-car-trial="riftfin-t2"]')).toHaveCount(0);
    await expect(page.locator('[data-car-trial="crimson-gt"]')).toBeVisible();
    await expect(car(page, 'crimson-gt')).toHaveAttribute('data-car-access', 'locked');
  });

  test(`an expired Riftfin T2 trial is locked, never restartable and leaves the GT trial alone in ${locale}`, async ({ gameplayPage: page, gameplayURL }) => {
    await openCars(page, gameplayURL, locale, { 'skyline-rush-riftfin-t2-trial-started-at': Date.now() - DAY - 60_000 });
    await expect(car(page, 'riftfin-t2')).toHaveAttribute('data-car-access', 'locked');
    await expect(row(page, 'riftfin-t2')).toContainText(copy.ended);
    await expect(page.locator('[data-car-trial="riftfin-t2"]')).toHaveCount(0);
    await expect(page.locator('[data-car-trial="crimson-gt"]')).toBeVisible();
  });
}
