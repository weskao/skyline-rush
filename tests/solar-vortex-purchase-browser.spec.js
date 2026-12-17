import { expect } from '@playwright/test';
import { test, captureHooks, dressedAs, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { gotoHome, openGarage } from './helpers/test.js';
import { createWave3LocalDemo } from '../src/wave3-local-demo.ts';
import { encodeWave3DemoCheckpoint, WAVE3_DEMO_STORAGE_PREFIX } from '../src/wave3-demo-storage.ts';
import { SOLAR_VORTEX_PRICE } from '../src/car-catalog.ts';

test.use({ keepAcquisitionOpen: true, hasTouch: true });
const key = WAVE3_DEMO_STORAGE_PREFIX + 'guest';
const id = 'solar-vortex-gt';
const readSave = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).snapshot, key);

async function preview(page, url, demoPoints, quality = 'low') {
  const demo = createWave3LocalDemo();
  const original = demo.getCheckpoint();
  demo.restoreCheckpoint({ ...original, snapshot: { ...original.snapshot, demoPoints } });
  const raw = encodeWave3DemoCheckpoint(demo.getCheckpoint(), Date.now());
  await captureHooks(page);
  await widenModelDeadline(page, true);
  await page.addInitScript(({ key, raw, quality }) => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality, enabled: true, comfortable: false }));
    if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
  }, { key, raw, quality });
  await gotoHome(page, url);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await openGarage(page);
  const wing = page.locator('#garage-wing');
  await expect(wing).toBeVisible();
  await wing.click();
  const card = page.locator('#garage-screen [data-car="solar-vortex-gt"]');
  await card.tap();
  await expect(wing).toBeHidden();
  await page.locator('#garage-screen [data-car="roadster"]').tap();
  await expect(wing).toBeVisible();
  await expect(wing).toHaveAttribute('aria-checked', 'true');
  await wing.click();
  await card.tap();
  await expect(card).toHaveAttribute('data-car-access', 'locked');
  await expect(card).toHaveAttribute('data-car-preview', 'true');
  await expect(page.locator('#garage-screen [data-car-trial="solar-vortex-gt"]')).toHaveCount(0);
  const buy = page.locator('[data-car-buy="solar-vortex-gt"]');
  await expect(buy).toBeVisible();
  return { card, buy };
}

test('Solar Vortex GT confirms its price, premieres once and only drives after an explicit pick', async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(100_000));
  await page.setViewportSize({ width: 1100, height: 740 });
  const { card, buy } = await preview(page, gameplayURL, SOLAR_VORTEX_PRICE + 37, 'medium');
  await expect(buy).toContainText('1,400');
  await expect.poll(() => page.locator('.garage-showroom-brief > p').evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  })).toBe(1);
  await buy.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('solar-preview.png'), scale: 'css' });
  await buy.click();
  await expect(page.locator('#confirm-cancel')).toBeFocused();
  await expect(page.locator('#confirm-body')).toContainText('37');
  await page.locator('#confirm-cancel').click();
  await expect(page.locator('#confirm-dialog')).toBeHidden();
  expect((await readSave(page)).demoPoints).toBe(SOLAR_VORTEX_PRICE + 37);
  await buy.click();
  await page.locator('#confirm-accept').click();
  const reveal = page.locator('#acquisition-reveal');
  await expect(reveal.getByRole('heading', { name: 'Solar Vortex GT' })).toBeVisible();
  await expect(reveal.locator('.acquisition-status')).toContainText('Demo vehicle');
  const stage = reveal.locator('[data-car-showcase="solar-vortex-gt"] [data-cinematic]');
  await expect(stage).toHaveAttribute('data-shot', 'hero', { timeout: ciTimeout(26000) });
  await expect(stage).toHaveAttribute('data-cinematic', 'still', { timeout: ciTimeout(26000) });
  await page.screenshot({ path: info.outputPath('solar-premiere.png'), scale: 'css' });
  await expect(card).toHaveAttribute('data-car-equipped', 'false');
  expect(await readSave(page)).toMatchObject({ demoPoints: 37, demoInventory: [id] });
  await reveal.locator('[data-action="drive"]').click();
  await expect(card).toHaveAttribute('data-car-equipped', 'true');
  await reveal.locator('.acquisition-continue').click();
  await expect(reveal).toBeHidden();
  await expect(buy).toHaveCount(0);
  await page.reload();
  await expect.poll(() => dressedAs(page), { timeout: ciTimeout(26000) }).toBe(id);
  await openGarage(page);
  await expect(card).toHaveAttribute('data-car-equipped', 'true');
  await expect(card).toHaveAttribute('data-car-access', 'owned');
  await expect(page.locator('#garage-wing')).toBeHidden();
  await expect(reveal).toBeHidden();
  expect((await readSave(page)).demoPoints).toBe(37);
});

test.describe('Solar point shortfall', () => {
  test.use({ locale: 'zh-TW', reducedMotion: 'reduce' });
  test('explains how to earn missing points in both phone orientations', async ({ page, gameplayURL }, info) => {
    const { buy } = await preview(page, gameplayURL, SOLAR_VORTEX_PRICE - 123);
    await expect(page.locator('[data-rim-panel="garage"]')).toContainText('解鎖車輛後即可套用。');
    for (const viewport of [{ width: 320, height: 740 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await buy.scrollIntoViewIfNeeded();
      await expect(buy).toBeDisabled();
      await expect(buy).toBeInViewport({ ratio: .99 });
      await expect(page.locator('[data-car-offer]')).toContainText('尚缺 123');
      await expect(page.locator('[data-car-offer]')).toContainText('任務');
      await expect.poll(() => buy.evaluate(button => button.clientWidth >= button.scrollWidth &&
        button.clientHeight >= button.scrollHeight && button.offsetHeight >= 44)).toBe(true);
      await page.screenshot({ path: info.outputPath('solar-shortfall-' + viewport.width + '.png'), scale: 'css' });
    }
    await expect(page.locator('#acquisition-reveal')).toBeHidden();
    expect((await readSave(page)).demoInventory).toEqual([]);
  });
});

test('Solar carries its open roof into the race and steps from four to six to eight exhausts', async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(100_000));
  const { seedAllCars } = await import('./helpers/gt-progress.js');
  await seedAllCars(page);
  await captureHooks(page);
  await page.addInitScript(id => {
    localStorage.setItem('skyline-rush-car', JSON.stringify(id));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', enabled: true }));
  }, id);
  await gotoHome(page, gameplayURL);
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await openGarage(page);
  const roof = page.locator('#garage-roof');
  await expect(roof).toHaveAttribute('aria-checked', 'false');
  const deck = () => page.evaluate(() => window.gameScene.composer.passes[0].scene.getObjectByName('solar_deck')?.rotation.x);
  await expect.poll(deck, { timeout: ciTimeout(20000) }).toBe(0);
  await roof.click();
  await expect.poll(deck, { intervals: [50, 100] }).toBeGreaterThan(.25);
  await page.screenshot({ path: info.outputPath('solar-retract.png') });
  await expect.poll(deck).toBe(0);
  await page.screenshot({ path: info.outputPath('solar-open.png') });
  await page.locator('#garage-close').click();
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(20000) });
  const jets = () => page.evaluate(() => {
    const car = window.gameScene.player;
    const ports = car.getObjectByName('Rear ports');
    return ports.children.filter(m => m.visible && m.name.startsWith('Cold gas nozzle')).reduce((n, m) => n + m.count, 0);
  });
  await expect.poll(() => page.evaluate(() => window.gameScene.player.getObjectByName('solar_roof')?.position.y)).toBeLessThan(.9);
  const rearPower = () => page.evaluate(() => {
    const car = window.gameScene.player.getObjectByName('solar_deck').parent;
    return car.getObjectByName('body').material.emissiveIntensity;
  });
  await expect.poll(rearPower).toBe(0);
  await page.keyboard.down('ArrowDown');
  await expect.poll(rearPower).toBeGreaterThan(1);
  await page.screenshot({ path: info.outputPath('solar-braking.png') });
  await page.keyboard.up('ArrowDown');
  await expect.poll(rearPower).toBe(0);
  await page.keyboard.down('ShiftLeft');
  await expect.poll(jets).toBe(4);
  await page.screenshot({ path: info.outputPath('solar-boost.png') });
  await page.keyboard.up('ShiftLeft');
  await page.evaluate(() => Object.assign(window.gameplay.race.player, { nitroTime: 8, speed: 90, fuel: 100 }));
  await expect.poll(jets).toBe(6);
  await page.screenshot({ path: info.outputPath('solar-nitro.png') });
  await page.keyboard.down('ShiftLeft');
  await expect.poll(jets).toBe(8);
  await page.screenshot({ path: info.outputPath('solar-combined.png') });
  await page.keyboard.up('ShiftLeft');
});
