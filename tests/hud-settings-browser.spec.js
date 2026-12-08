import { openSettingsSection, toggleSettingsSection } from './helpers/settings-browser.js';
import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

// Race HUD options sit in the VFX panel; the gear opens the settings hub and audio controls.
// Real clicks fail if another layer covers a control, so each one is clicked on every screen shape.
const DEVICES = [
  ['desktop', { width: 1440, height: 900 }, false],
  ['laptop', { width: 1280, height: 720 }, false],
  ['phone', { width: 390, height: 844 }, true],
  ['small-phone', { width: 320, height: 568 }, true],
  ['phone-landscape', { width: 844, height: 390 }, true],
  ['fold-cover', { width: 344, height: 882 }, true],
  ['fold-open', { width: 882, height: 1104 }, true],
  ['fold-open-landscape', { width: 1104, height: 882 }, true],
];

async function expectInside(control, viewport) {
  const box = await control.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

// The same settings dialog owns both Audio and Display.
async function expectSettingsHub(page) {
  await openSettingsSection(page, 'audio');
  await expect(page.locator('#settings-panel')).toBeVisible();
  await expect(page.locator('#settings-panel input[name="hud-mode"]').first()).toBeHidden();
  await expect(page.locator('#settings-button')).toHaveAttribute('aria-label', 'Game settings');
  await page.locator('#settings-close').click();
}

// Click every Race HUD control in the Display panel and verify that defaults are restored.
async function setRaceHudFromVfxPanel(page, name, viewport, phase) {
  await toggleSettingsSection(page, 'display');
  const panel = page.locator('#vfx-panel');
  const click = async control => { await control.scrollIntoViewIfNeeded(); await expectInside(control, viewport); await control.click(); };
  const immersive = panel.getByRole('radio', { name: 'Immersive' });
  const competitive = panel.getByRole('radio', { name: 'Competitive' });
  const activeColor = 'rgba(143, 229, 255, 0.1)', inactiveColor = 'rgba(0, 0, 0, 0)';
  await expect(immersive.locator('..')).toHaveCSS('background-color', activeColor);
  await expect(competitive.locator('..')).toHaveCSS('background-color', inactiveColor);
  await click(competitive);
  await expect(page.locator('body')).toHaveAttribute('data-hud-mode', 'competitive');
  await expect(immersive.locator('..')).toHaveCSS('background-color', inactiveColor);
  await expect(competitive.locator('..')).toHaveCSS('background-color', activeColor);
  for (const [label, flag] of [['Show leaderboard', 'leaderboard'], ['Show minimap', 'map'], ['Show secondary stats', 'telemetry']]) {
    await click(panel.getByRole('checkbox', { name: label }));
    await expect(page.locator('body')).toHaveAttribute(`data-hud-${flag}-visible`, 'false');
  }
  for (const [value, name] of [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]) {
    const choice = panel.locator(`input[name="minimap-size"][value="${value}"]`);
    await click(choice);
    await expect(choice).toBeChecked();
    await expect(page.locator('body')).toHaveAttribute('data-minimap-size', value);
    expect(await page.evaluate(() => localStorage.getItem('skyline-rush-minimap-size')), name).toBe(value);
  }
  const defaultScope = await page.evaluate(() => matchMedia('(pointer: coarse)').matches ? 'nearby' : 'full');
  await expect(panel.locator(`input[name="minimap-scope"][value="${defaultScope}"]`)).toBeChecked();
  for (const scope of ['full', 'nearby']) {
    const choice = panel.locator(`input[name="minimap-scope"][value="${scope}"]`);
    await click(choice);
    await expect(choice).toBeChecked();
    await expect(page.locator('body')).toHaveAttribute('data-minimap-scope', scope);
    expect(await page.evaluate(() => localStorage.getItem('skyline-rush-minimap-scope'))).toBe(scope);
    if (phase === 'paused') await expect(page.locator('#race-route-map > svg')).toHaveAttribute('data-minimap-scope', scope);
  }
  for (const label of ['NITRO / BOOST ready sound', 'NITRO / BOOST ready animation']) {
    const box = panel.getByRole('checkbox', { name: label });
    await click(box);
    await expect(box).not.toBeChecked();
  }
  if (process.env.HUD_SHOT_DIR) await page.screenshot({ path: `${process.env.HUD_SHOT_DIR}/${name}-${phase}.png` });
  const reset = panel.getByRole('button', { name: 'Reset HUD to default' });
  // The native button face is white under the panel's light text: it showed as a blank box.
  expect(await reset.evaluate(node => getComputedStyle(node).backgroundColor), `${name} ${phase}`).toBe('rgba(0, 0, 0, 0)');
  await click(reset);
  await expect(page.locator('body')).toHaveAttribute('data-minimap-size', 'auto');
  await expect(panel.locator('input[name="minimap-size"][value="auto"]')).toBeChecked();
  await expect(panel.locator(`input[name="minimap-scope"][value="${defaultScope}"]`)).toBeChecked();
  await expect(page.locator('body')).toHaveAttribute('data-hud-mode', 'hybrid');
  await click(panel.getByRole('radio', { name: 'Immersive' }));
  await click(reset);
  await expect(page.locator('body')).toHaveAttribute('data-hud-mode', 'hybrid');
  await toggleSettingsSection(page, 'display');
  await expect(panel).toBeHidden();
}

// Keep one viewport per test so software WebGL cannot consume the next viewport's timeout budget.
for (const [name, viewport, hasTouch] of DEVICES) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch, isMobile: hasTouch });
    for (const phase of ['ready', 'paused']) test(`${name} ${phase}: Race HUD is set from the VFX panel`, async ({ page }) => {
      test.setTimeout(ciTimeout(90_000));
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      // HUD layout and pointer targets are independent of graphics quality. Keep the live race light on software WebGL.
      await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' })));
      await page.goto('/');
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await expectSettingsHub(page);
      if (phase === 'paused') {
        await page.locator('#start-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(25_000) });
        await page.locator('#pause-button').click();
        await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
      }
      await setRaceHudFromVfxPanel(page, name, viewport, phase);
      expect(errors).toEqual([]);
    });
  });
}
