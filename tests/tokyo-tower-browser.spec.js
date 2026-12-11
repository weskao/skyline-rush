import { clickLobbyOption } from './helpers/home-lobby.js';
import { test } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { saveArtifact } from './helpers/artifact.js';
import { ciTimeout } from './helpers/ci.js';
import { waitForWorldFrame } from './helpers/test.js';

// Real WebGL evidence for Tokyo Afterdark's tower (assets-src/tokyo-afterdark/asset-brief.md "Tower"): the far model
// from the S-bend and the detailed model on the approach and beside the plaza, on desktop and in both phone orientations.
const OUT = process.env.TOWER_SHOTS || 'artifacts/tokyo-tower';
const VIEWPORTS = [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone-portrait', { width: 390, height: 844 }, true],
  ['phone-landscape', { width: 844, height: 390 }, true],
];
// Stations (m): the far model past its 630 m switch, the showcase approach, and the last one that keeps the tower in frame.
const STATIONS = [['far', 3300], ['approach', 3640], ['near', 3850]];

for (const [name, viewport, hasTouch] of VIEWPORTS) test.describe(`tokyo tower ${name}`, () => {
  test.use({ viewport, hasTouch });

  test('the tower stands lit over the plaza at night', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(120_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.evaluate(() => {
      localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
    });
    await page.reload();
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await clickLobbyOption(page, '[data-track="tokyo"]');
    // Home frames the tower approach (.claude/rules/track-showcase.md): the kit's tower must be in that picture too.
    await waitForWorldFrame(page);
    await expect.poll(() => page.evaluate(() => window.gameScene.scene.getObjectByName('Tokyo Afterdark Blender scenery')
      ?.getObjectByName('World Tour landmark: tower')?.visible ?? false), { timeout: ciTimeout(30_000) }).toBe(true);
    await page.evaluate(async () => { for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame); });
    await saveArtifact(page, { path: `${OUT}/${name}-home.jpeg`, quality: 80 });
    await page.locator('#start-button').click();
    await expect(page.locator('#race-status')).not.toHaveText('READY', { timeout: ciTimeout(15_000) });
    await expect(page.locator('#countdown')).toBeHidden({ timeout: ciTimeout(30_000) });
    await page.evaluate(() => { const { race } = window.gameplay; race.traffic = []; race.pickups = []; race.rings = []; race.rivals = []; });
    for (const [label, distance] of STATIONS) {
      await page.evaluate(at => {
        cancelAnimationFrame(window.towerPin);
        const { race } = window.gameplay;
        const pin = () => {
          if (race.phase === 'racing') Object.assign(race.player, { distance: at, x: 0, speed: 0, altitude: 0, verticalSpeed: 0 });
          window.towerPin = requestAnimationFrame(pin);
        };
        pin();
      }, distance);
      await page.evaluate(async () => { for (let i = 0; i < 50; i++) await new Promise(requestAnimationFrame); });
      const tower = await page.evaluate(() => {
        // The fallback scene keeps a hidden landmark of the same name; the kit's own stands under its root.
        const group = window.gameScene.scene.getObjectByName('Tokyo Afterdark Blender scenery').getObjectByName('World Tour landmark: tower');
        const drawn = group.children.find(child => child.visible);
        const lamps = [];
        drawn.traverse(mesh => { if (mesh.isMesh && mesh.material.isMeshBasicMaterial) lamps.push(mesh.material.vertexColors); });
        return { visible: group.visible, model: drawn.name, lamps };
      });
      expect(tower.visible).toBe(true);
      expect(tower.model).toBe(label === 'far' ? 'tower_far' : 'tower');
      await saveArtifact(page, { path: `${OUT}/${name}-${label}.jpeg`, quality: 80 });
      // The floodlit steel carries its baked light in vertex colours (src/tokyo-scenery.ts `light`).
      expect.soft(tower.lamps.some(Boolean), `${label}: baked light`).toBe(true); // soft: every station is still captured
    }
    expect(errors).toEqual([]);
  });
});
