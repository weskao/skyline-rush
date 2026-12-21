import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { frames, hold } from './helpers/tokyo-race.js';
import { trackFrame } from '../src/track-paths.ts';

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
  await page.goto(`${gameplayURL}?raced=tokyo&perf=deep&seed=12345`, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.waitForFunction(() => window.gameScene && window.gameplay?.race.trackId === 'tokyo');
  await page.evaluate(() => {
    const { composer, scene } = window.gameScene, render = composer.render.bind(composer);
    const stage = scene.getObjectByName('TrafficVehicles');
    const scenery = scene.getObjectByName('Distance-anchored continuous scenery');
    const positions = name => {
      const mesh = stage.children.find(part => part.visible && part.material.name === name);
      if (!mesh) return [];
      // The race rebases world coordinates every frame. Compare against the scenery's fixed road origin.
      const offset = scenery.matrixWorld.elements;
      return Array.from({ length: mesh.count }, (_, i) => [12, 13, 14].map(axis => mesh.instanceMatrix.array[i * 16 + axis] - offset[axis]));
    };
    window.tokyoTraffic = { grid: [] };
    composer.render = (...args) => {
      const result = render(...args), race = window.gameplay.race, observed = window.tokyoTraffic;
      const sample = {
        phase: race.phase, elapsed: race.elapsed, countdown: race.countdown,
        player: race.player.distance,
        physical: race.traffic.filter(car => car.kind).map(car => [car.kind, car.x, car.distance, !!car.body]),
        bus: positions('bus_livery'), taxi: positions('taxi_sign'),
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
  // A slow WebGL frame can consume the remaining wall-clock countdown. Compare the two phase boundaries.
  const first = grid[0];
  expect(first?.countdown).toBe(3);
  expect(go.elapsed).toBe(0);
  expect(go.player).toBe(first.player);
  for (const frame of grid) {
    expect(frame.physical).toEqual(go.physical);
    expect(frame.player).toBe(go.player);
    expect(frame.elapsed).toBe(0);
  }
  for (const kind of ['bus', 'taxi']) {
    expect(go.physical.filter(([id, , , solid]) => id === `tokyo-${kind}` && solid).length).toBeGreaterThan(1);
    expect(go[kind].length).toBeGreaterThan(0);
    expect(first[kind].length).toBeGreaterThan(0);
    expect(first[kind][0]).not.toEqual(go[kind][0]);
  }
  expect([...files].sort()).toEqual(['tokyo-bus-low.glb', 'tokyo-bus.glb', 'tokyo-taxi.glb']);
  expect(await page.evaluate(() => {
    const fleet = window.gameScene.scene.getObjectByName('TrafficVehicles');
    return fleet.children.flatMap(({ material, geometry }) => {
      const image = material.map?.image;
      return image && geometry.hasAttribute('uv') ? [[material.name, image.width, image.height]] : [];
    }).sort();
  })).toEqual([['bus_display', 512, 128], ['bus_display_low', 256, 64], ['bus_seat', 128, 128]]);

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
    expect(Math.hypot(...after[2].map((value, axis) => value - before[2][axis]))).toBeLessThan(.001);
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

test('Tokyo traffic remains visible where it can collide beyond the timing line', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(120_000));
  await captureHooks(page);
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
    localStorage.setItem('skyline-rush-tutorial-completed', '1');
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(`${gameplayURL}?raced=tokyo&perf=deep&seed=12345`, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });

  const length = await page.evaluate(() => {
    const { race } = window.gameplay;
    race.rivals = [];
    race.traffic = ['tokyo-bus', 'tokyo-taxi', undefined].map(kind => race.traffic.find(car => car.kind === kind));
    race.traffic.forEach((car, i) => Object.assign(car, {
      distance: race.length + 12 + 10 * i, x: [-4.8, 0, 4.8][i], homeX: [-4.8, 0, 4.8][i],
      speed: 10, cruise: 10, altitude: 0, cooldown: 0,
    }));
    return race.length;
  });
  await hold(page, { distance: length - 9, x: 2.5, speed: 0, altitude: 0 });
  const { point, forward } = trackFrame('tokyo', length, true);
  const runout = () => page.evaluate(({ point, forward }) => {
    const { scene } = window.gameScene;
    const origin = scene.getObjectByName('Distance-anchored continuous scenery').matrixWorld.elements;
    const models = scene.getObjectByName('TrafficVehicles');
    const shared = scene.getObjectByName('Traffic');
    const parts = [models.getObjectByName('tokyo-bus:lit0'), models.getObjectByName('tokyo-taxi:lit0'), shared.getObjectByName('2:paint')];
    return parts.map(mesh => {
      if (!mesh.visible || mesh.count !== 1) return null;
      const [x, y, z] = [12, 13, 14].map(axis => mesh.instanceMatrix.array[axis] - origin[axis]);
      return (x - point.x) * forward[0] + (y - point.y) * forward[1] + (z - point.z) * forward[2];
    });
  }, { point, forward });
  // Passing the draw and pose check requires traffic to continue beyond FINISH, without collapsing to the line.
  const onRunout = distances => distances.every((distance, i) => distance > 10 + 10 * i && distance < 50 + 10 * i);
  await expect.poll(async () => onRunout(await runout()), { timeout: ciTimeout(5_000), message: 'all three traffic vehicles remain on the visible road beyond FINISH' }).toBe(true);

  await page.evaluate(() => {
    cancelAnimationFrame(window.deckPin);
    const { race } = window.gameplay;
    Object.assign(race.player, { distance: race.length - 1, speed: 65 });
  });
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
  await expect.poll(async () => onRunout(await runout()), { message: 'FINISH keeps drawing the same run-out traffic' }).toBe(true);
});
