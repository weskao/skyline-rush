import { test } from './helpers/gameplay-browser.js';
import { expect, openGarage, settled, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { openLobbyModes } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

const paint = (button, pseudo) => button.evaluate((node, layer) => {
  const s = getComputedStyle(node, layer);
  return { border: s.borderColor, background: s.background, shadow: s.boxShadow, color: s.color,
    transform: s.transform, clip: s.clipPath, outline: s.outlineStyle, filter: s.filter, transition: s.transitionDuration };
}, pseudo);

async function checkHover(page, button, { pseudo = null, change = 'border' } = {}) {
  await button.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const before = await paint(button, pseudo);
  const box = await button.boundingBox();
  await button.hover();
  await expect.poll(async () => (await paint(button, pseudo))[change]).not.toBe(before[change]);
  const after = await paint(button, pseudo);
  expect(after.transform).toBe(before.transform);
  expect(after.clip).toBe(before.clip);
  expect(await button.boundingBox()).toEqual(box);
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await paint(button, pseudo))[change]).toBe(before[change]);
}

test.describe('desktop mouse feedback', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('keeps Home feedback and fills hover gaps in Progress, Settings and Garage', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(90_000));
    await waitForHome(page);
    expect(await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)).toBe(true);
    const airflow = page.locator('#home-airflow-toggle');
    await checkHover(page, airflow);
    await expect(airflow).toHaveAttribute('aria-pressed', 'false');

    await page.locator('#intro .history-button').click();
    const history = page.locator('#history-screen');
    await settled(history);
    const daily = history.locator('#history-tab-daily');
    await checkHover(page, daily);
    const selected = history.locator('#history-tabs button[aria-selected="true"]');
    const active = await paint(selected);
    await selected.hover();
    expect(await paint(selected)).toEqual(active);
    await page.keyboard.press('Escape');

    await page.locator('#settings-button').click();
    const settings = page.locator('#settings-panel');
    await settled(settings);
    await settings.locator('[data-settings-section="display"]').click();
    await checkHover(page, settings.locator('#vfx-reset'));
    await page.keyboard.press('Escape');

    await openGarage(page);
    const garage = page.locator('#garage-screen');
    // The showroom navigation uses its bevel pseudo-element, not a rectangular border.
    await checkHover(page, garage.locator('.garage-section-nav button[aria-pressed="false"]:visible').first(), { pseudo: '::before', change: 'background' });
    await garage.locator('#garage-studio-open').click();
    await checkHover(page, garage.locator('#garage-zoom-in'));
  });

  test('Workshop stays accessible and inactive controls do not highlight', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(80_000));
    await waitForHome(page);
    await openLobbyModes(page);
    await checkHover(page, page.locator('#mode-gallery-back'));
    // Warm Done/Apply brightens the clipped bevel without repainting the transparent border.
    await checkHover(page, page.locator('#mode-gallery-done'), { change: 'filter' });
    const mode = page.locator('#lobby-mode-options button[data-race-mode="eventlab"]');
    await mode.click();
    const dialog = page.locator('#event-lab-dialog');
    await settled(dialog);
    const reset = dialog.locator('#lab-reset');
    await checkHover(page, reset);
    await page.keyboard.press('Tab');
    await reset.focus();
    await expect(reset).toBeFocused();
    expect((await paint(reset)).outline).toBe('solid');
    const undo = dialog.locator('#lab-undo');
    await expect(undo).toBeDisabled();
    const disabled = await paint(undo);
    await undo.hover({ force: true });
    expect(await paint(undo)).toEqual(disabled);
    await page.mouse.move(0, 0);
    await reset.evaluate(el => { el.inert = true; });
    const inert = await paint(reset);
    await reset.hover({ force: true });
    expect(await paint(reset)).toEqual(inert);
    await reset.evaluate(el => { el.inert = false; });
    await page.emulateMedia({ forcedColors: 'active' });
    await dialog.locator('h2').click();
    await page.mouse.move(0, 0);
    await reset.hover();
    expect((await paint(reset)).outline).toBe('dashed');
    expect((await paint(reset)).shadow).toBe('none');
  });

  test('winning podium action faces respond without changing angle or button geometry', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(95_000));
    await waitForWorldFrame(page);
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'countdown');
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await page.evaluate(() => {
      const race = window.gameplay.race;
      race.elapsed = 52;
      Object.assign(race.player, { distance: race.length - 10, speed: 60 });
    });
    await expect(page.locator('#race-overlay')).toHaveAttribute('data-action-rail', '');
    await settled(page.locator('#race-overlay .overlay-content'));
    await checkHover(page, page.locator('#choose-track'), { pseudo: '::before', change: 'background' });
  });
});

test.describe('touch with a wide desktop-class viewport', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('new hover paint is not applied on a touch-primary device', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(50_000));
    await waitForHome(page);
    expect(await page.evaluate(() => matchMedia('(hover: none) and (pointer: coarse)').matches)).toBe(true);
    await page.locator('#intro .history-button').tap();
    const history = page.locator('#history-screen');
    await settled(history);
    const daily = history.locator('#history-tab-daily');
    const before = await paint(daily);
    // Deliberately synthesize even a mouse hover: the new style must still be gated on the primary pointer.
    await daily.hover();
    expect(await paint(daily)).toEqual(before);
    await daily.tap();
    await expect(daily).toHaveAttribute('aria-selected', 'true');
  });
});
