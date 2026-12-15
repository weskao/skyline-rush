import { test, expect } from './helpers/test.js';
import { writeFile } from 'node:fs/promises';
import { RACE_TRACKS, COURSE_TRACKS } from '../src/race-tracks.ts';
import { CIRCUIT_ID } from '../src/circuit-track.ts';
import { TOKYO_TOWER } from '../src/tokyo-layout.ts';
import { TOKYO_SHORTCUTS } from '../src/tokyo-shortcuts.ts';
for(const id of ['taipei', 'tokyo', 'alpine', 'coastal', 'cosmic']){
  const {length, sections} = RACE_TRACKS[id];
  const {from, to} = sections.find(s => s.type === 'boost-tunnel');
  test(`${id}: three-dimensional driving world remains live before, during, and after the tunnel`,async({page},info)=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/tests/fixtures/world-tour-mid-race.html');
    await page.waitForFunction(()=>window.worldTourReady===true);
    const positions=[0,length*.25,from-40,from+6,(from+to)/2,to+5,to+200,length*.94];
    let programs;
    for(const distance of positions){
      const response=await page.evaluate(([name,d])=>window.worldTourProbe(name,d),[id,distance]);
      expect(response.id).toBe(id);
      expect(response.distance).toBeGreaterThanOrEqual(0);
      await page.waitForTimeout(90);
      // The track's first frame warms up every shader; entering or leaving the tunnel must not compile more
      // (a changing light count or a first-drawn material stalls WebKit and flashes black on iPhone).
      programs??=await page.evaluate(()=>window.worldTourPrograms());
      expect(await page.evaluate(()=>window.worldTourPrograms())).toBe(programs);
    }
    // Long-running RAF render checks the actual failure path around each
    // energy tunnel instead of taking only one isolated mid-race screenshot.
    const sweep=await page.evaluate(([name,from,to])=>
      window.worldTourSweep(name,from-180,to+180,180),[id,from,to]);
    expect(sweep.arrivedAt).toBe(to+180);
    expect(errors).toEqual([]);
    await page.screenshot({path:info.outputPath(`world-tour-${id}-mid-race.png`),animations:'disabled'});
  });
}

test('all seven reprofiled roads render the same Classic and Elimination finish, and continue beyond it in Endless', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/tests/fixtures/world-tour-mid-race.html');
  await page.waitForFunction(() => window.worldTourReady === true);
  for (const id of ['aurora', 'spiral', 'taipei', 'tokyo', 'alpine', 'coastal', 'cosmic']) {
    const { length } = RACE_TRACKS[id];
    for (const [mode, distance] of [['classic', length - 30], ['endless', length + 250], ['elimination', length - 30]]) {
      expect(await page.evaluate(([id, distance, mode]) => window.worldTourProbe(id, distance, mode),
        [id, distance, mode])).toEqual({ id, distance });
    }
  }
  expect(await page.evaluate(() => window.worldTourPrograms())).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test.describe('Tokyo detailed landmarks', () => {
  // Match the main suite's raster scale on CPU WebGL while keeping the High asset tier.
  test.use({ deviceScaleFactor: process.env.CI ? 0.25 : 1 });

  test('Tokyo streams the real Blender landmarks on High and keeps the race live from plaza to finish', async ({ page }, info) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/tests/fixtures/world-tour-mid-race.html');
    await page.waitForFunction(() => window.worldTourReady);
    const preview = await page.evaluate(() => window.worldTourPreviewProbe('tokyo', { quality: 'high' }, 24));
    expect(preview.landmarks.some(landmark => landmark.kind === 'tower' && landmark.visible)).toBe(true);
    expect(preview).toMatchObject({ tokyoLandmarks: 'attached', tokyoRoad: 'high', tokyoYatai: 'attached' });
    // Warm real materials at the suite viewport before taking the desktop captures.
    await page.setViewportSize({ width: 1440, height: 900 });
    const figures = [];
    const sectors = { crossing: 664, sBends: 3170, tower: TOKYO_TOWER.preview + 70, hairpin: 3900,
      stationEntry: 4782, rail: 4936, stationExit: 5308, finish: 9960 };
    for (const [sector, distance] of Object.entries(sectors)) {
      const load = await page.evaluate(at => window.worldTourSettleAt('tokyo', at), distance);
      figures.push({ sector, ...load });
      await page.screenshot({ path: info.outputPath(`tokyo-${sector}.png`) });
    }
    for (const { id, from, to } of TOKYO_SHORTCUTS) {
      for (const [phase, distance, branch] of [
        ['entry', from - 40], ['road', (from + to) / 2, id], ['rejoin', to - 35, id],
      ]) {
        const load = await page.evaluate(([at, active]) => window.worldTourSettleAt('tokyo', at, active), [distance, branch]);
        if (branch) expect(Math.abs(load.playerScreenX)).toBeLessThan(.35);
        figures.push({ sector: 'shortcut-' + id + '-' + phase, ...load });
        await page.screenshot({ path: info.outputPath('tokyo-shortcut-' + id + '-' + phase + '.png') });
      }
    }
    await writeFile(info.outputPath('render-load.json'), JSON.stringify(figures, null, 2) + '\n');
    await info.attach('Tokyo WebGL render load', { path: info.outputPath('render-load.json'), contentType: 'application/json' });
    expect(figures.every(frame => frame.drawCalls > 0 && frame.triangles > 0)).toBe(true);
    expect(errors).toEqual([]);
  });
});

for (const [label, viewport] of Object.entries({ portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 } })) {
  test(`Tokyo keeps the road and detailed tower visible on a touch ${label} viewport`, async ({ browser }, info) => {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport });
    try {
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('/tests/fixtures/world-tour-mid-race.html');
      await page.waitForFunction(() => window.worldTourReady);
      const preview = await page.evaluate(() => window.worldTourPreviewProbe('tokyo', { quality: 'medium' }, 24));
      expect(preview).toMatchObject({ tokyoLandmarks: 'attached', tokyoRoad: 'medium', tokyoYatai: 'attached' });
      for (const [sector, distance] of [['crossing', 664], ['tower', TOKYO_TOWER.preview + 70], ['rail', 4936]]) {
        await page.evaluate(at => window.worldTourSettleAt('tokyo', at), distance);
        await page.screenshot({ path: info.outputPath(`tokyo-${label}-${sector}.png`) });
      }
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('Tokyo opens its procedural course when the detailed kit is unavailable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/models/tokyo-afterdark/tokyo-afterdark.glb', route => route.fulfill({ status: 404 }));
  await page.goto('/tests/fixtures/world-tour-mid-race.html');
  await page.waitForFunction(() => window.worldTourReady);
  const result = await page.evaluate(() => window.worldTourPreviewProbe('tokyo', { quality: 'medium' }, 12));
  expect(result.landmarks.some(landmark => landmark.kind === 'tower' && landmark.visible)).toBe(true);
  expect(result.tokyoLandmarks).toMatch(/^fallback:/);
  expect(errors).toEqual([]);
});

test('Tokyo keeps its scene when the yatai props kit is unavailable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/models/tokyo-yatai/tokyo-yatai.glb', route => route.fulfill({ status: 404 }));
  await page.goto('/tests/fixtures/world-tour-mid-race.html');
  await page.waitForFunction(() => window.worldTourReady);
  const result = await page.evaluate(() => window.worldTourPreviewProbe('tokyo', { quality: 'medium' }, 12));
  expect(result.tokyoLandmarks).toBe('attached');
  expect(result.tokyoYatai).toMatch(/^fallback:/);
  expect(result.tokyoVendors).toBe('procedural');
  expect(errors).toEqual([]);
});

for (const quality of ['low', 'ultra']) {
  test(`Tokyo railway renders on ${quality} quality`, async ({ page }, info) => {
    await page.goto('/tests/fixtures/world-tour-mid-race.html');
    await page.waitForFunction(() => window.worldTourReady);
    const preview = await page.evaluate(quality => window.worldTourPreviewProbe('tokyo', { quality }, 24), quality);
    if (quality === 'ultra') expect(preview).toMatchObject({ tokyoLandmarks: 'attached', tokyoYatai: 'attached' });
    else {
      expect(preview.tokyoLandmarks).not.toBe('attached');
      expect(preview.tokyoVendors).toBe('procedural');
    }
    const frame = await page.evaluate(() => window.worldTourSettleAt('tokyo', 4936));
    expect(frame.triangles).toBeGreaterThan(0);
    await page.screenshot({ path: info.outputPath(`tokyo-${quality}-rail.png`) });
  });
}

// Actual instanced TorusGeometry normals, not just mathematical route frames. Reduced motion reveals
// the base frame of even the intentionally animated hoops; existing animation tests remain unchanged.
const ringMaps = [...Object.keys(RACE_TRACKS), ...Object.keys(COURSE_TRACKS), CIRCUIT_ID];
for (const id of ringMaps) {
  test(`${id}: all collection ring planes are perpendicular to their own road`, async ({ page }, info) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/tests/fixtures/world-tour-mid-race.html');
    await page.waitForFunction(() => window.worldTourReady === true);
    const audits = [];
    for (const seed of id === 'tokyo' ? [1, 2, 99] : [1, 99]) {
      audits.push(await page.evaluate(([id, seed]) => window.worldTourRingAudit(id, seed), [id, seed]));
    }
    if (id !== CIRCUIT_ID) for (const mode of ['endless', 'elimination']) {
      audits.push(await page.evaluate(([id, mode]) => window.worldTourRingAudit(id, 1, mode), [id, mode]));
    }
    await info.attach(id + ' ring orientation audit', { body: JSON.stringify(audits, null, 2), contentType: 'application/json' });
    for (const audit of audits) {
      expect(audit.checked).toBeGreaterThan(0);
      expect(audit.checked, JSON.stringify(audit)).toBe(audit.expected);
      expect(audit.failures, JSON.stringify(audit)).toEqual([]);
      expect(audit.maxAngle).toBeLessThanOrEqual(.1);
    }
    expect(errors).toEqual([]);
  });
}

for (const [label, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 }, portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 },
})) test(`Tokyo ring orientation visual evidence on ${label}`, async ({ page }, info) => {
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tests/fixtures/world-tour-mid-race.html');
  await page.waitForFunction(() => window.worldTourReady === true);
  for (const distance of [3530, 3870, 4200]) {
    await page.evaluate(at => window.worldTourSettleAt('tokyo', at), distance);
    await page.screenshot({ path: info.outputPath(`tokyo-rings-${label}-${distance}.png`) });
  }
});
