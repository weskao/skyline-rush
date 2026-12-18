import { test, expect, gotoHome, waitForWorldFrame } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { ciTimeout } from './helpers/ci.js';

const MODES = ['classic', 'custom', 'free', 'time', 'gauntlet', 'checkpoint',
  'cup', 'stunt', 'endless', 'circuit', 'elimination'];

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`Home keeps live track art and a distinct mode preview across all modes (${viewport.width}x${viewport.height})`, async ({ page }) => {
    test.setTimeout(ciTimeout(150_000));
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-locale', 'zh-TW');
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
    });
    await gotoHome(page);
    await waitForWorldFrame(page);
    const preview = page.locator('#home-mode-preview');
    await expect(preview).toBeVisible();
    for (const mode of MODES) {
      await clickLobbyOption(page, `button[data-race-mode="${mode}"]`);
      await expect(preview).toHaveAttribute('data-mode', mode);
      await expect(page.locator('#home-mode-preview-title')).not.toBeEmpty();
      await expect(page.locator('#home-mode-preview-description')).not.toBeEmpty();
      await expect(page.locator('#home-mode-preview-rules')).not.toBeEmpty();
      await expect(preview.locator('svg')).toBeVisible();
      await expect(page.locator('#world')).toBeVisible();
      if (mode === 'circuit') {
        await expect(page.locator('#lobby-hero-map')).toHaveAttribute('data-theme', 'harbor-circuit');
        await expect(page.locator('#lobby-hero-map svg')).toBeVisible();
      }
      const bounds = await preview.boundingBox();
      expect(bounds.x, mode).toBeGreaterThanOrEqual(0);
      expect(bounds.y, mode).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width, mode).toBeLessThanOrEqual(viewport.width + 1);
      expect(bounds.y + bounds.height, mode).toBeLessThanOrEqual(viewport.height + 1);
    }
  });
}

// Keep the same ten ordinary transitions and the Circuit round trip. Split a long
// software-WebGL sweep into separately reported flows so setup and each mode have a bounded budget.
const UPCOMING_MODE_SEQUENCES = [
  ['custom', 'free', 'time', 'gauntlet', 'checkpoint'],
  ['cup', 'stunt', 'endless', 'elimination', 'classic'],
];
for (const modes of UPCOMING_MODE_SEQUENCES) {
  test(`a Coming Soon map remains visible on Home when changing ordinary game modes (${modes[0]} to ${modes.at(-1)})`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
    await gotoHome(page);
    await clickLobbyOption(page, '[data-upcoming-track="dune-tempest"]');
    for (const mode of modes) await test.step(`switch to ${mode}`, async () => {
      await clickLobbyOption(page, `button[data-race-mode="${mode}"]`);
      await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'dune-tempest');
      await expect(page.locator('#home-mode-preview')).toHaveAttribute('data-mode', mode);
      await expect(page.locator('#start-button')).toBeDisabled();
    });
  });
}

test('Circuit temporarily replaces a Coming Soon map and Custom restores it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-music', 'off'));
  await gotoHome(page);
  await clickLobbyOption(page, '[data-upcoming-track="dune-tempest"]');
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'dune-tempest');
  await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'harbor-circuit');
  await expect(page.locator('#home-mode-preview')).toHaveAttribute('data-mode', 'circuit');
  await clickLobbyOption(page, 'button[data-race-mode="custom"]');
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'dune-tempest');
  await expect(page.locator('#home-mode-preview')).toHaveAttribute('data-mode', 'custom');
  await expect(page.locator('#start-button')).toBeDisabled();
});

test('the Event Lab authored race has its own Home mode preview before Start', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
  });
  await page.goto('/');
  await clickLobbyOption(page, 'button[data-race-mode="eventlab"]');
  await expect(page.locator('#event-lab-dialog')).toBeVisible();
  await page.locator('#lab-use').click();
  await expect(page.locator('#event-lab-dialog')).toBeHidden();
  await expect(page.locator('#home-mode-preview')).toHaveAttribute('data-mode', 'eventlab');
  await expect(page.locator('#home-mode-preview-title')).not.toBeEmpty();
  await expect(page.locator('#world')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
});

test('Harbor Circuit does not replace the chosen sprint route in the other modes', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
  });
  await gotoHome(page);
  await clickLobbyOption(page, '[data-track="neon"]');
  const home = page.locator('#intro'), map = page.locator('#lobby-hero-map');
  await expect(home).toHaveAttribute('data-lobby-track', 'neon');
  await clickLobbyOption(page, 'button[data-race-mode="circuit"]');
  await expect(home).toHaveAttribute('data-lobby-track', 'harbor-circuit');
  await expect(map).toHaveAttribute('data-theme', 'harbor-circuit');
  for (const mode of ['time', 'classic', 'free']) {
    await clickLobbyOption(page, `button[data-race-mode="${mode}"]`);
    await expect(home).toHaveAttribute('data-lobby-track', 'neon');
    await expect(map).toHaveAttribute('data-theme', 'neon');
  }
});
