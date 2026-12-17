import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';

// The LED's own behaviour (shape, braking/nitro power, startup scan, flow, reduced motion) is tests/rear-light.test.js.
// This keeps only the wiring in src/world.js: the real race reaches update() and a new race reaches reset().
const lightState = page => page.evaluate(() => {
  const bar = window.gameScene.player.getObjectByName('Continuous rear LED');
  if (!bar) return null;
  const core = bar.getObjectByName('Rear LED core');
  return { width: core.parent.scale.x, intensity: core.material.emissiveIntensity };
});

test('rear LED follows the real race: braking brightens it and a restart scans it outward again', async ({ gameplayPage: page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await expect.poll(() => lightState(page)).not.toBeNull();
  await expect.poll(async () => (await lightState(page)).width).toBe(1);
  await page.locator('#start-button').click();
  await expect.poll(async () => (await lightState(page)).width).toBeLessThan(1);
  await expect.poll(async () => (await lightState(page)).width).toBe(1);
  const cruising = await lightState(page);
  await page.evaluate(() => {
    const race = window.gameplay.race;
    race.phase = 'paused';
    race.player.braking = true;
  });
  await expect.poll(async () => (await lightState(page)).intensity).toBeGreaterThan(cruising.intensity * 2);
  await page.evaluate(() => { window.gameplay.race.phase = 'racing'; window.gameplay.race.player.braking = false; window.gameplay.race.traffic = []; });
  await page.keyboard.press('Backspace');
  await expect.poll(async () => (await lightState(page)).width).toBeLessThan(1);
  await expect.poll(async () => (await lightState(page)).width).toBe(1);
  expect(errors).toEqual([]);
});

// The GLB car covers that LED, so the player sees the model's own lamp: read the drawn pixels, not the hidden part.
test('the drawn tail lamp spreads from the middle to both tips while the 3 is up', async ({ gameplayPage: page }) => {
  await expect.poll(() => page.evaluate(() => !!window.gameScene.player.getObjectByName('tail_light'))).toBe(true);
  await page.evaluate(() => {
    window.pin = 3;
    const id = setInterval(() => {
      const { race } = window.gameplay;
      if (race.phase !== 'countdown') return;
      clearInterval(id);
      Object.defineProperty(race, 'countdown', { get: () => window.pin, set() {}, configurable: true });
    }, 0);
  });
  await page.locator('#start-button').click();
  await expect.poll(() => page.evaluate(() => window.gameplay.race.phase)).toBe('countdown');
  // The lamp alone, seen square from behind into a small target: [middle, left tip, right tip] red, 0 to 255.
  const lamp = () => page.evaluate(() => {
    const { player, renderer, scene, camera } = window.gameScene;
    const mesh = player.getObjectByName('tail_light'), { min, max } = mesh.geometry.boundingBox;
    const view = camera.clone(), V = player.position.constructor, reds = [];
    const Target = window.gameScene.composer.renderTarget1.constructor, target = new Target(9, 9), px = new Uint8Array(4);
    for (const share of [0, -0.94, 0.94]) {
      const at = mesh.localToWorld(new V((min.x + max.x) / 2 + share * (max.x - min.x) / 2, (min.y + max.y) / 2, max.z));
      view.position.copy(at).add(new V(0, 0, 1).transformDirection(player.matrixWorld).multiplyScalar(1.5));
      view.lookAt(at); view.fov = 4; view.near = 0.1; view.aspect = 1; view.updateProjectionMatrix(); view.updateMatrixWorld();
      renderer.setRenderTarget(target); renderer.render(scene, view);
      let red = 0;
      for (let y = 0; y < 9; y++) { renderer.readRenderTargetPixels(target, 4, y, 1, 1, px); red = Math.max(red, px[0] - px[1]); }
      reds.push(red);
    }
    renderer.setRenderTarget(null); target.dispose();
    return reds;
  });
  const at = async left => {
    await page.evaluate(v => { window.pin = v; }, left);
    await page.evaluate(() => new Promise(done => { let n = 4; (function next() { n-- ? requestAnimationFrame(next) : done(); })(); }));
    return lamp();
  };
  const dark = await at(3), middle = await at(2.65), full = await at(2.2);
  for (const i of [0, 1, 2]) expect(dark[i], `dark ${dark} / full ${full}`).toBeLessThan(full[i] * 0.4);
  expect(middle[0], `middle first: ${middle}`).toBeGreaterThan(full[0] * 0.9);
  for (const i of [1, 2]) expect(middle[i], `tips later: ${middle}`).toBeLessThan(full[i] * 0.4);
});
