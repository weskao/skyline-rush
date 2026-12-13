import { toggleSettingsSection } from './helpers/settings-browser.js';
import { expect } from '@playwright/test';
import { captureHooks, test, programs } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

// Task 5: Coast Medium+ draws the coast-scenery.glb scans (cliffs, rocks, palms, sea arch, rails, lamp posts) instead
// of the procedural rocks/trees and box lamp posts. The GLB attaches before GO and its programs are built by the warmup, never mid-race.
// CPU-only CI draws a High frame in ~0.5 s; the 3 s countdown (~70 clamped frames) outlasts the 30 s default.
const racing = page => expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(30000) });
const status = page => page.locator('#world').getAttribute('data-coast-scenery');
const boats = page => page.locator('#world').getAttribute('data-coast-boats');
const layer = page => page.evaluate(() => {
  const pieces = {};
  window.gameScene.scene.getObjectByName('Coast scenic details').traverse(o => { if (o.isInstancedMesh) pieces[o.name] = { visible: o.visible, count: o.count }; });
  return pieces;
});

/** The skyline group (160 buildings, 18 windows each) and the three bridge towers (named in src/bridge-towers.ts). */
const skyline = page => page.evaluate(() => {
  const { scene } = window.gameScene;
  const city = scene.children.find(o => o.isGroup && o.children.some(c => c.isInstancedMesh && c.instanceMatrix.count === 160 * 18));
  const towers = scene.children.filter(o => o.isGroup && o.name === 'Bridge tower');
  return { city: city.visible, towers: towers.map(tower => tower.visible && tower.children.every(c => c.material.visible)) };
});

async function withQuality(page, quality) {
  // The dev server alone fills the default 250-entry resource-timing buffer; keep every fetch of the reloaded document.
  await page.addInitScript(() => performance.setResourceTimingBufferSize(20000));
  await page.evaluate(tier => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier, preset: 'cinematic', enabled: true })), quality);
  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
}

test('Coast High attaches the scenery GLB before GO and compiles nothing after it', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await withQuality(page, 'high');
  await expect.poll(() => status(page), { timeout: ciTimeout(40000) }).toBe('attached');
  await expect.poll(async () => (await layer(page)).cliff_a?.visible || (await layer(page)).cliff_b?.visible).toBe(true);
  const pieces = await layer(page);
  expect(pieces['Coast shoreline rocks'].visible).toBe(false);
  expect(pieces.guard_rail.count).toBeGreaterThan(0);
  // The boats on the open water (coast-boats.glb) join before GO too: their one program is part of `before` below.
  await expect.poll(() => boats(page), { timeout: ciTimeout(40000) }).toBe('attached');
  await expect.poll(async () => { const fleet = await layer(page); return ['sailboat_a', 'sailboat_b', 'motorboat'].reduce((sum, name) => sum + (fleet[name]?.visible ? fleet[name].count : 0), 0); }).toBeGreaterThanOrEqual(4);
  await page.locator('#start-button').click();
  await racing(page);
  await page.waitForTimeout(ciTimeout(300));
  const before = await programs(page);
  await page.evaluate(() => { const { player } = window.gameplay.race; player.nitroTime = 4; player.speed = 90; });
  await page.waitForTimeout(ciTimeout(1500));
  expect(await programs(page)).toBe(before);
  expect(errors).toEqual([]);
});

// Measured on High 2026-11-14 with the far coast in and the city and bridge towers out (full-scene steps 3 and 4):
// home 491, race 257 to 322. Before step 4 the same frames were 650 and 469 to 500.
const DRAW_CALL_CAP = { home: 540, race: 380 };
test('Coast High stays under the draw-call cap on the home showcase and in a race', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  const calls = () => page.evaluate(() => window.gameScene.renderer.info.render.calls);
  await withQuality(page, 'high');
  await expect.poll(() => status(page), { timeout: ciTimeout(40000) }).toBe('attached');
  await expect.poll(() => page.locator('#world').getAttribute('data-coast-sea'), { timeout: ciTimeout(40000) }).toBe('water');
  // Attachment publishes allocated pools before the next scene update places the instances.
  // Four near chunks × 20 rails proves the placement pass has run (the allocated pool holds 160).
  await expect.poll(() => page.evaluate(() => window.gameScene.scene.getObjectByName('guard_rail')?.count),
    { timeout: ciTimeout(40000) }).toBe(80);
  const far = await page.evaluate(() => { // the far coast: headlands in the decimated far pools, none in the 11k close pools, cones off
    const { scene } = window.gameScene, drawn = names => names.reduce((sum, name) => sum + scene.getObjectByName(name).count, 0);
    return { headlands: drawn(['cliff_a_far', 'cliff_b_far']), fullScans: drawn(['cliff_a', 'cliff_b']),
      cones: scene.children.find(o => o.isInstancedMesh && o.geometry.type === 'ConeGeometry').material.visible };
  });
  expect(far.headlands).toBeGreaterThanOrEqual(6);
  expect(far.fullScans).toBeLessThanOrEqual(8); // one close cliff per 120 m chunk, eight chunks on High; the headlands were 8 more
  expect(far.cones).toBe(false);
  expect(await skyline(page)).toEqual({ city: false, towers: [false, false, false] }); // D1, D2
  expect(await calls()).toBeLessThanOrEqual(DRAW_CALL_CAP.home);
  await page.locator('#start-button').click();
  await racing(page);
  let peak = 0;
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(ciTimeout(300)); peak = Math.max(peak, await calls()); }
  expect(peak).toBeLessThanOrEqual(DRAW_CALL_CAP.race);
});

/** The GLB lamp posts' luminaires (top of the housing, at its road end: the instance origin is not the pivot, the
 *  node carries its dequantization offset), world.js's emissive lamp heads (24 boxes) and whether its box posts
 *  (48 boxes) still draw. */
const lighting = page => page.evaluate(() => {
  const { scene } = window.gameScene, m = new scene.matrix.constructor(), v = scene.position.clone();
  const spots = (mesh, local = [0, 0, 0]) => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return v.fromArray(local).applyMatrix4(m.premultiply(mesh.matrixWorld)).toArray(); });
  const boxes = (count, kind) => scene.children.find(o => o.isInstancedMesh && o.geometry.type === 'BoxGeometry' && o.instanceMatrix.count === count && o.material[kind]);
  const posts = scene.getObjectByName('lamp_post');
  posts?.geometry.computeBoundingBox();
  const { min, max } = posts?.geometry.boundingBox ?? {};
  return { posts: posts ? spots(posts, [(min.x + max.x) / 2, max.y, max.z]) : [], heads: spots(boxes(24, 'isMeshBasicMaterial')), boxPosts: boxes(48, 'isMeshStandardMaterial').material.visible };
});
/** GLB posts whose luminaire has no lamp head in it (the head sits .48 m in from the housing's end, .17 m under its
 *  top; a post on the wrong side or facing away is metres off). Up to two always are: the chunk window starts as far
 *  as 240 m behind the car, the lamp heads 120 m. */
const unlit = ({ posts, heads }) => posts.filter(([x, y, z]) => !heads.some(([hx, hy, hz]) => Math.hypot(hx - x, hz - z) < .7 && Math.abs(hy - y) < .3)).length;

test('Coast High stands a modelled lamp post under every lamp head, on the grid and after driving, and drops the box posts', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  await withQuality(page, 'high');
  await expect.poll(() => status(page), { timeout: ciTimeout(40000) }).toBe('attached');
  await expect.poll(async () => (await lighting(page)).posts.length).toBe(16); // two per 120 m chunk, eight chunks on High
  await expect.poll(async () => (await lighting(page)).boxPosts).toBe(false);
  expect(unlit(await lighting(page))).toBeLessThanOrEqual(2);
  await page.locator('#start-button').click();
  await racing(page);
  // Every 60 m the lamp heads used to change sides (a head's side came from its slot in the moving window), so on
  // every other 60 m stretch all the posts stood opposite their lamps. One sample each 20 m over 160 m, never
  // retried: a retry would wait for the car to drive into the next, matching stretch.
  for (let step = 1; step <= 8; step++) {
    await page.evaluate(() => new Promise(drawn => { window.gameplay.race.player.distance += 20; requestAnimationFrame(() => requestAnimationFrame(drawn)); }));
    expect(unlit(await lighting(page)), `${step * 20} m on`).toBeLessThanOrEqual(2);
  }
});

test('Coast Low never fetches the scenery GLB and keeps the procedural rocks and trees', async ({ gameplayPage: page }) => {
  await withQuality(page, 'low');
  await page.waitForTimeout(ciTimeout(1500));
  expect(await status(page)).toBeNull(); // settled: Low never requests, so nothing can arrive later
  expect(await boats(page)).toBeNull(); // settled: as above
  const pieces = await layer(page);
  expect(pieces['Coast shoreline rocks'].visible).toBe(true);
  expect(Object.keys(pieces).some(name => /^(cliff_|sailboat_|motorboat)/.test(name))).toBe(false);
  expect(await skyline(page)).toEqual({ city: true, towers: [true, true, true] }); // owner decision 2026-11-14: Low keeps them
  expect(await lighting(page)).toMatchObject({ posts: [], boxPosts: true }); // Low keeps the box lamp posts
  // This document's own fetches; the fixture's first (default-tier) page may have requested it before the reload.
  const requests = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(n => /coast-(scenery|boats|greenery)\.glb/.test(n)));
  expect(requests).toEqual([]);
});

test('Coast High puts the 2K KTX2 asphalt on the road before GO, offline: transcoder and textures come from this origin', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  const foreign = [];
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => { foreign.push(route.request().url()); return route.abort(); });
  await withQuality(page, 'high');
  await expect.poll(() => page.locator('#world').getAttribute('data-coast-road'), { timeout: ciTimeout(40000) }).toBe('high');
  const road = await page.evaluate(() => {
    let found = null;
    window.gameScene.scene.traverse(o => { if (o.material?.name === 'coast_asphalt') found = { maps: ['map', 'normalMap', 'roughnessMap', 'aoMap'].map(k => !!o.material[k]?.isCompressedTexture) }; });
    return found;
  });
  expect(road).toEqual({ maps: [true, true, true, true] });
  const ktx2 = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(n => /basis_transcoder|asphalt_.*\.ktx2/.test(n)));
  expect(ktx2.some(n => n.includes('basis_transcoder'))).toBe(true);
  expect(ktx2.filter(n => /asphalt_.*_2k\.ktx2/.test(n)).length).toBe(3);
  expect(foreign).toEqual([]);
});

test('Coast Ultra compiles the detail-normal road before GO without shader errors', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await withQuality(page, 'ultra');
  await expect.poll(() => page.locator('#world').getAttribute('data-coast-road'), { timeout: ciTimeout(40000) }).toBe('ultra');
  await page.locator('#start-button').click();
  await racing(page);
  await page.waitForTimeout(ciTimeout(300));
  const before = await programs(page);
  await page.waitForTimeout(ciTimeout(1000));
  expect(await programs(page)).toBe(before);
  expect(errors.filter(e => /shader|WebGLProgram|webgl/i.test(e))).toEqual([]);
});

test('switching Coast to rain mid-race only moves uniforms: no program compiles', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(90000));
  await withQuality(page, 'high');
  await expect.poll(() => page.locator('#world').getAttribute('data-coast-road'), { timeout: ciTimeout(40000) }).toBe('high');
  await expect.poll(() => status(page), { timeout: ciTimeout(40000) }).toBe('attached');
  await page.locator('#start-button').click();
  await racing(page);
  await page.waitForTimeout(ciTimeout(300));
  const before = await programs(page);
  // world.js shows a session preset in custom/free races; flip this race to rain in place.
  await page.evaluate(() => { const race = window.gameplay.race; race.mode = 'free'; race.session = { ...race.session, presentation: { visualPreset: 'rain' } }; });
  await page.waitForTimeout(ciTimeout(1500));
  expect(await programs(page)).toBe(before);
  expect(await page.locator('#world').getAttribute('data-coast-road')).toBe('high'); // settled: the road never swaps while racing
});

for (const [label, search] of [['plain', ''], ['legacy', '?3d=1&look=3d&model=roadster']]) {
  test(`Coast applies quality to the ${label} URL and restores Low graphics`, async ({ page, gameplayURL }) => {
    test.setTimeout(ciTimeout(90000));
    await captureHooks(page);
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'high' })));
    await page.goto(gameplayURL + search);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await expect.poll(() => status(page), { timeout: ciTimeout(40000) }).toBe('attached');
    const world = page.locator('#world');
    await expect(world).toHaveAttribute('data-coast-road', 'high', { timeout: ciTimeout(40000) });
    await expect(world).toHaveAttribute('data-coast-sky', 'day:4096', { timeout: ciTimeout(40000) });
    await expect.poll(() => skyline(page)).toEqual({ city: false, towers: [false, false, false] });
    const path = test.info().outputPath(`coast-high-${label}.png`);
    await page.screenshot({ path });
    await test.info().attach(`coast-high-${label}`, { path, contentType: 'image/png' });
    await toggleSettingsSection(page, 'display');
    await page.locator('select[data-vfx="quality"]').selectOption('low', { force: true });
    await expect(world).toHaveAttribute('data-coast-road', 'procedural');
    await expect(world).toHaveAttribute('data-coast-sky', 'procedural');
    await expect.poll(() => skyline(page)).toEqual({ city: true, towers: [true, true, true] });
  });
}
