import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { frames, hold } from './helpers/tokyo-race.js';

const SHOTS = process.env.TOKYO_TRAFFIC_SHOTS;

test('Tokyo draws moving side-street GLBs outside the physical traffic fleet', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  const errors = [], files = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/THREE\.WebGLProgram|WebGL: INVALID/i.test(message.text())) errors.push(message.text());
  });
  page.on('response', response => {
    const { pathname } = new URL(response.url());
    if (response.ok() && /\/models\/tokyo-(bus|taxi)\//.test(pathname)) files.add(pathname.split('/').pop());
  });
  await captureHooks(page);
  if (process.env.TOKYO_TRAFFIC_DISABLE_HMR) await page.routeWebSocket(url => url.port === new URL(gameplayURL).port, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
    localStorage.setItem('skyline-rush-tutorial-completed', '1');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(`${gameplayURL}?raced=tokyo&seed=12345`, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(45_000) });
  expect(await page.evaluate(() => {
    const { race } = window.gameplay;
    return { track: race.trackId, physical: race.traffic.length > 0 && race.traffic.every(car => !car.kind && !car.body) };
  })).toEqual({ track: 'tokyo', physical: true });
  expect([...files].sort()).toEqual(['tokyo-bus.glb', 'tokyo-taxi.glb']);

  for (const [kind, material, distance, x] of [['bus', 'bus_cabin', 590, -7], ['taxi', 'taxi_sign', 764, 8]]) {
    await page.evaluate(({ kind, material }) => {
      const { scene } = window.gameScene, stage = scene.getObjectByName('TrafficVehicles');
      for (const mesh of stage.children) mesh.onBeforeRender = () => {};
      const mesh = stage.children.find(part => part.name.startsWith(`tokyo-${kind}:`) && part.material.name === material);
      const observed = window.tokyoTrafficDraws = { count: 0 };
      mesh.onBeforeRender = () => {
        if (window.gameplay.race.phase !== 'racing' || !stage.visible || !mesh.visible) return;
        observed.count++;
        const position = Array.from(mesh.instanceMatrix.array.slice(12, 15));
        observed.last = position;
        observed.first ??= position;
      };
    }, { kind, material });
    await hold(page, { distance, x, speed: 0, altitude: 0 });
    await expect.poll(() => page.evaluate(() => {
      const { count, first, last } = window.tokyoTrafficDraws;
      return count > 2 && first.some((value, index) => Math.abs(value - last[index]) > .05);
    }), { timeout: ciTimeout(12_000) }).toBe(true);
    await frames(page, 18);
    const observed = await page.evaluate(kind => {
      const { renderer, scene } = window.gameScene;
      const stage = scene.getObjectByName('TrafficVehicles');
      const meshes = stage.children.filter(mesh => mesh.visible && mesh.name.startsWith(`tokyo-${kind}:`));
      return {
        gl: !renderer.getContext().isContextLost() && renderer.info.render.calls > 0,
        batches: meshes.length,
        count: Math.max(...meshes.map(mesh => mesh.count)),
        triangles: meshes.reduce((total, { geometry }) => total + (geometry.index?.count ?? geometry.attributes.position.count) / 3, 0),
        samples: window.tokyoTrafficDraws.count,
      };
    }, kind);
    expect(observed.gl).toBe(true);
    expect(observed.count).toBe(1);
    expect(observed.batches).toBeLessThanOrEqual(kind === 'bus' ? 15 : 10);
    expect(observed.samples).toBeGreaterThan(2);
    if (SHOTS) {
      await expect(page.locator('#countdown')).toBeHidden();
      await page.screenshot({ path: `${SHOTS}/tokyo-side-street-${kind}.png` });
      console.log(kind, JSON.stringify(observed));
    }
  }
  await page.evaluate(() => cancelAnimationFrame(window.deckPin));
  expect(errors).toEqual([]);
});
