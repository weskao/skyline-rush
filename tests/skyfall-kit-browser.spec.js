import { clickLobbyOption } from './helpers/home-lobby.js';
import { test as gameplay } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ciTimeout } from './helpers/ci.js';
import { waitForWorldFrame } from './helpers/test.js';

// The tier is seeded before the fixture's first load: a second cold load of the dev server outlasted Home's wait.
const test = gameplay.extend({
  skyfallTier: ['low', { option: true }],
  page: async ({ page, skyfallTier }, use) => {
    await page.addInitScript(tier => {
      performance.setResourceTimingBufferSize(20000); // the Low fetch check reads every entry
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier, preset: 'cinematic', enabled: true }));
    }, skyfallTier);
    await use(page);
  },
});

// Skyfall's Blender landmark kit (src/courses/skyfall-kit.ts) on real WebGL: Medium and High draw the kit in place of
// the procedural sky rings, gate rings, bridge, ribs and relics; Low keeps the procedural parts and never fetches it.
const OUT = process.env.SKYFALL_KIT_SHOTS || 'artifacts/skyfall-kit';
const GROUND = ['a-ground', 'b-ground', 'c-ground'];
// On midway-one, 70 m before the cable-stayed bridge (510-820 m) with the 105 m sky ring ahead of it.
const BRIDGE_APPROACH = { edge: 'midway-one', s: 440 };
test.use({ unlockedAccess: true });

async function openSkyfall(page, quality) {
  await expect(page.locator('body')).toHaveAttribute('data-vfx-quality', quality);
  await clickLobbyOption(page, '[data-upcoming-track="skyfall-archipelago"]');
  await waitForWorldFrame(page);
}

/** Drives the player along the ground branches to `stop` without drawing (the page keeps its own frame loop). */
const driveTo = (page, stop) => page.evaluate(async ({ stop, branches }) => {
  const { stepRace } = await import('/src/game.js');
  const { chooseBranchByLateral } = await import('/src/course-race.ts');
  const race = window.gameplay.race, you = race.course.cars.get('YOU'), graph = race.course.spec.graph;
  const selected = { approach: branches[0], 'midway-one': branches[1], 'midway-two': branches[2] };
  for (let i = 0; i < 60 * 400 && race.phase === 'racing' &&
    !(you.travel.currentEdgeId === stop.edge && you.travel.localS >= stop.s); i++) {
    const edge = you.travel.currentEdgeId, next = selected[edge];
    race.player.x = next ? [-5, 0, 5].find(x => chooseBranchByLateral(graph, edge, x, 2.5) === next) : 0;
    stepRace(race, { throttle: true, boost: true }, 1 / 60);
  }
  return { edge: you.travel.currentEdgeId, s: you.travel.localS, falls: race.player.falls };
}, { stop, branches: GROUND });

/** What Skyfall draws: kit pools by node, and any procedural part that names a node and is still visible. */
const drawn = page => page.evaluate(() => {
  const world = window.gameScene.scene.getObjectByName('Skyfall playable world'), kit = {}, procedural = [];
  world?.traverse(o => {
    if (o.userData.skyfallKit && o.visible && o.count > 0) kit[o.name.replace('Skyfall kit ', '')] = (kit[o.name.replace('Skyfall kit ', '')] ?? 0) + o.count;
    if ((o.userData.kitNode || o.userData.kitPieces) && o.visible) procedural.push(o.name);
  });
  return { world: !!world, kit, procedural };
});

async function startAndReachBridge(page) {
  await page.locator('#start-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(60_000) });
  const at = await driveTo(page, BRIDGE_APPROACH);
  expect(at).toMatchObject({ edge: BRIDGE_APPROACH.edge, falls: 0 });
  await page.keyboard.press('Escape'); // pause: the camera settles on the stopped car (browser-test-stability.md)
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
  await page.evaluate(async () => { for (let i = 0; i < 120; i++) await new Promise(requestAnimationFrame); });
}

for (const [device, viewport, touch] of [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone-portrait', { width: 390, height: 844 }, true],
  ['phone-landscape', { width: 844, height: 390 }, true],
]) for (const quality of ['medium', 'high']) test.describe(`Skyfall kit ${quality} ${device}`, () => {
  test.use({ viewport, hasTouch: touch, skyfallTier: quality });
  test('draws the Blender landmark kit in place of the procedural buildings', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(180_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await openSkyfall(page, quality);
    await startAndReachBridge(page);
    const scene = await drawn(page);
    expect(scene.world).toBe(true);
    expect(scene.procedural).toEqual([]);
    for (const node of ['sky_ring_105', 'bridge_beam', 'bridge_pylon', 'bridge_socket', 'bridge_cable', 'checkpoint_ring'])
      expect(scene.kit[node], node).toBeGreaterThan(0);
    // the pause panel blurs the picture: resume with the camera already settled and take the next frame
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, `${quality}-${device}-bridge.png`) });
    expect(errors).toEqual([]);
  });
});

test('Low keeps the procedural buildings and never fetches the kit', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(180_000));
  await openSkyfall(page, 'low');
  await startAndReachBridge(page);
  const scene = await drawn(page);
  expect(scene.kit).toEqual({});
  expect(scene.procedural).toContain('Skyfall giant stone sky ring');
  // settled: this document's own fetches, read after the race reached the bridge
  expect(await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name)
    .filter(name => name.includes('skyfall-landmarks')))).toEqual([]);
});

// Before/After evidence (performance.md): the same build, seed, route, stop and tier, with the kit (After) and with
// its GLB refused so the procedural parts stay (Before). ABAB, fresh page per run. Opt-in: SKYFALL_KIT_PERF=1.
for (const quality of ['medium', 'high']) test.describe(`Skyfall kit A/B ${quality}`, () => {
  test.skip(!process.env.SKYFALL_KIT_PERF, 'evidence run only');
  test.use({ viewport: { width: 1440, height: 900 }, skyfallTier: quality, gameplaySearch: '?perf=deep&seed=12345' });
  for (const [run, side] of [[1, 'before'], [1, 'after'], [2, 'before'], [2, 'after'], [3, 'before'], [3, 'after']])
    test(`${side} run ${run}`, async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(240_000));
      if (side === 'before') await page.route(/skyfall-landmarks\.glb/, route => route.abort());
      await openSkyfall(page, quality);
      await startAndReachBridge(page);
      expect(Object.keys((await drawn(page)).kit).length > 0).toBe(side === 'after');
      const deep = () => page.locator('#perf-overlay').evaluate(el => JSON.parse(el.dataset.deep || '{}'));
      // draws and triangles of the settled bridge approach; a paused race renders on demand only, so time the race:
      // AUTO drives on from the bridge for one 20 s window (PERF_WINDOW) on the same seed and route
      const still = (await deep()).reports?.['paused/skyfall-archipelago'];
      await page.keyboard.press('Escape');
      await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
      await page.evaluate(async () => { const end = performance.now() + 21_000; while (performance.now() < end) await new Promise(requestAnimationFrame); });
      const live = await deep(), report = live.reports?.['racing/skyfall-archipelago'];
      const row = { quality, side, run, gpuStatus: live.gpuStatus, load: still?.load, raceLoad: report?.load, config: report?.config,
        gpuFrameMs: report?.metrics?.gpuFrameMs, frameIntervalMs: report?.metrics?.frameIntervalMs,
        cpuRenderSubmissionMs: report?.metrics?.cpuRenderSubmissionMs, passes: ['scene', 'bloom', 'lens'].map(p => report?.metrics?.[p]?.p50) };
      mkdirSync(OUT, { recursive: true });
      appendFileSync(join(OUT, 'ab.jsonl'), JSON.stringify(row) + '\n');
      expect(row.load?.drawCalls).toBeGreaterThan(0);
      expect(row.gpuFrameMs?.count ?? 0, `GPU timer ${row.gpuStatus}`).toBeGreaterThan(0);
    });
});
