import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { frames, hold } from './helpers/tokyo-race.js';

const SHOTS = process.env.TOKYO_TRAFFIC_SHOTS;

test('Tokyo draws multiple moving and collidable buses and taxis plus fixed roadside copies', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(120_000));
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
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high', preset: 'cinematic', enabled: true }));
    localStorage.setItem('skyline-rush-tutorial-completed', '1');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(`${gameplayURL}?raced=tokyo&seed=12345`, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.waitForFunction(() => window.gameScene && window.gameplay?.race.trackId === 'tokyo');
  await page.evaluate(() => {
    const { composer, scene } = window.gameScene, render = composer.render.bind(composer);
    const stage = scene.getObjectByName('TrafficVehicles');
    const positions = name => {
      const mesh = stage.children.find(part => part.visible && part.material.name === name);
      if (!mesh) return [];
      return Array.from({ length: mesh.count }, (_, i) => Array.from(mesh.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15)));
    };
    window.tokyoTraffic = { grid: [] };
    composer.render = (...args) => {
      const result = render(...args), race = window.gameplay.race, observed = window.tokyoTraffic;
      const sample = {
        phase: race.phase, elapsed: race.elapsed, countdown: race.countdown,
        player: race.player.distance,
        physical: race.traffic.filter(car => car.kind).map(car => [car.kind, car.x, car.distance, !!car.body]),
        bus: positions('bus_cabin'), taxi: positions('taxi_sign'),
      };
      observed.last = sample;
      if (race.phase === 'countdown') observed.grid.push(sample);
      if (race.phase === 'racing') observed.go ??= sample;
      return result;
    };
  });

  await page.locator('#start-button').click();
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => !!window.tokyoTraffic.go), { timeout: ciTimeout(40_000) }).toBe(true);
  await page.keyboard.up('ArrowUp');
  const { grid, go } = await page.evaluate(() => window.tokyoTraffic);
  expect(grid.length).toBeGreaterThan(2);
  expect(grid[0].countdown).toBe(3);
  expect(go.elapsed).toBe(0);
  expect(go.player).toBe(grid[0].player);
  for (const frame of grid) {
    expect(frame.physical).toEqual(go.physical);
    expect(frame.player).toBe(go.player);
    expect(frame.elapsed).toBe(0);
  }
  for (const kind of ['bus', 'taxi']) {
    expect(go.physical.filter(([id, , , solid]) => id === `tokyo-${kind}` && solid).length).toBeGreaterThan(1);
    expect(go[kind].length).toBeGreaterThan(0);
  }
  expect(grid[0].bus[0]).not.toEqual(grid.at(-1).bus[0]);
  expect([...files].sort()).toEqual(['tokyo-bus.glb', 'tokyo-taxi.glb']);

  for (const [kind, station, x] of [['bus', 590, -7], ['taxi', 764, 8]]) {
    await page.evaluate(({ station, x }) => {
      const { race } = window.gameplay;
      race.rivals = [];
      const local = ['tokyo-bus', 'tokyo-taxi'].flatMap(kind => race.traffic.filter(car => car.kind === kind).slice(0, 2));
      race.traffic = local;
      local.forEach((car, i) => Object.assign(car, {
        distance: station + 25 + i * 18, x: [-5, 1, 4, -1][i], homeX: [-5, 1, 4, -1][i],
        speed: 23, cruise: 23, altitude: 0,
      }));
    }, { station, x });
    await hold(page, { distance: station, x, speed: 0, altitude: 0 });
    await expect.poll(() => page.evaluate(kind => window.tokyoTraffic.last[kind].length, kind)).toBe(3);
    await frames(page, 8);
    const before = await page.evaluate(kind => window.tokyoTraffic.last[kind], kind);
    await frames(page, 12);
    const after = await page.evaluate(kind => window.tokyoTraffic.last[kind], kind);
    expect(after.slice(0, 2)).not.toEqual(before.slice(0, 2));
    expect(after[2]).toEqual(before[2]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tokyo-traffic-${kind}.png` });
  }

  await page.evaluate(() => cancelAnimationFrame(window.deckPin));
  for (const kind of ['bus', 'taxi']) {
    await page.evaluate(kind => {
      const { race } = window.gameplay, target = race.traffic.find(car => car.kind === `tokyo-${kind}`);
      race.traffic.forEach((car, i) => Object.assign(car, {
        distance: car === target ? 575 : 900 + i * 30, x: 2.5, homeX: 2.5,
        speed: 24, cruise: 24, altitude: 0, cooldown: 0,
      }));
      Object.assign(race.player, {
        distance: target.distance - target.body.rear - 3.2, x: 2.5, speed: 40,
        altitude: 0, verticalSpeed: 0, cooldown: 0, impact: undefined,
      });
      window.contactCount = race.player.collisions;
    }, kind);
    await page.keyboard.down('ArrowUp');
    await expect.poll(() => page.evaluate(() => window.gameplay.race.player.collisions > window.contactCount)).toBe(true);
    await page.keyboard.up('ArrowUp');
    expect(await page.evaluate(() => window.gameplay.race.player.impact?.kind)).toBe('vehicle');
  }
  expect(await page.evaluate(() => !window.gameScene.renderer.getContext().isContextLost())).toBe(true);
  expect(errors).toEqual([]);
});
