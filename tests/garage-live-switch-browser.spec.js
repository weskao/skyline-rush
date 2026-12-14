import { expect } from '@playwright/test';
import { test, widenModelDeadline } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { seedGtCareer } from './helpers/gt-progress.js';
import { useGarageRoadView } from './helpers/garage-browser.js';

test.beforeEach(async ({ page }) => {
  await seedGtCareer(page);
  await widenModelDeadline(page, true);
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
  });
});

for (const view of ['road', 'studio']) {
  test(`Garage ${view} keeps rendering while the target car is downloading`, async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(120_000));
    const world = page.locator('#world');
    const garage = page.locator('#garage-screen');
    await page.locator('#garage-button').click();
    await useGarageRoadView(page);
    const drawingRoad = () => page.evaluate(() => window.gameScene.composer.passes[0].scene === window.gameScene.scene);
    await expect.poll(drawingRoad, { timeout: ciTimeout(25_000) }).toBe(true);
    if (view === 'studio') {
      await garage.locator('#garage-studio-open').click();
      await expect(garage).toHaveAttribute('data-page', 'studio');
      // A loaded Roadster on the Road is not proof that the intended Studio has presented.
      await expect.poll(drawingRoad, { timeout: ciTimeout(25_000) }).toBe(false);
      await expect.poll(async () => JSON.parse(await world.getAttribute('data-garage-model-instances') ?? '{}').studio,
        { timeout: ciTimeout(25_000) }).toBeTruthy();
    }
    const modelIds = () => page.evaluate(() => {
      const ids = [];
      window.gameScene.composer.passes[0].scene.traverse(o => { if (o.userData.garageModel) ids.push(o.userData.garageModel); });
      return ids;
    });
    await expect.poll(modelIds, { timeout: ciTimeout(25_000) }).toContain('roadster2');
    // Cover both the default first switch and a switch from an already loaded non-default car.
    if (view === 'studio') {
      await garage.locator('[data-car="cyan-widebody-gt"]').click();
      await expect.poll(modelIds, { timeout: ciTimeout(25_000) }).toEqual(['cyan-widebody-gt']);
      await expect(garage.locator('[data-car="cyan-widebody-gt"]')).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(world).not.toHaveAttribute('data-frame-loading', /.*/);
    let requestSeen = false, release;
    const latch = new Promise(resolve => { release = resolve; });
    await page.route(/\/models\/cars\/crimson-gt\/crimson-gt(?:-low)?\.glb$/, async route => {
      requestSeen = true;
      await latch;
      await route.continue();
    });
    await page.evaluate(() => {
      const canvas = document.querySelector('#world'), { composer } = window.gameScene;
      const render = composer.render.bind(composer), scene = composer.passes[0].scene;
      const s = window.switchProbe = { frames: 0, sceneChanges: 0, hidden: 0, vehicleMoves: 0, canvas };
      const observer = new MutationObserver(records => { s.hidden += records.filter(record => record.oldValue === null).length; });
      observer.observe(canvas, { attributes: true, attributeFilter: ['data-frame-loading'], attributeOldValue: true });
      composer.render = dt => {
        const r = render(dt);
        s.frames++;
        if (canvas.dataset.cinematicNavigation === 'vehicle') s.vehicleMoves++;
        if (composer.passes[0].scene !== scene) s.sceneChanges++;
        return r;
      };
    });
    const stats = () => page.evaluate(() => {
      const { frames, sceneChanges, hidden, vehicleMoves, canvas } = window.switchProbe;
      return { frames, sceneChanges, hidden, vehicleMoves, sameCanvas: canvas === document.querySelector('#world') };
    });
    try {
      const selected = garage.locator('[data-car="crimson-gt"]');
      await selected.click();
      await expect.poll(() => requestSeen, { timeout: ciTimeout(10_000) }).toBe(true);
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      const arrival = garage.locator('[data-garage-car-arrival="crimson-gt"]');
      await expect(arrival).toBeVisible({ timeout: ciTimeout(3_000) });
      await expect.poll(() => page.evaluate(() => {
        const proxies = [];
        window.gameScene.composer.passes[0].scene.traverse(node => {
          if (node.userData.garageShimmer) proxies.push(node.userData.garageShimmer);
        });
        return proxies;
      })).toEqual(['crimson-gt']);
      await expect(garage.locator('[data-car="roadster"]')).toHaveAttribute('aria-pressed', 'false');
      await expect(world).not.toHaveAttribute('data-frame-loading', /.*/, { timeout: ciTimeout(3_000) });
      const current = (await stats()).frames;
      await expect.poll(async () => (await stats()).frames, { timeout: ciTimeout(10_000) }).toBeGreaterThan(current + 2);
      await expect(world).not.toHaveAttribute('data-frame-loading', /.*/);
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`${view}-pending.png`) });
    } finally { release(); }
    await expect.poll(async () => ({
      renderModels: await modelIds(),
      lifecycle: await world.getAttribute('data-garage-model'),
    }), { timeout: ciTimeout(25_000) }).toEqual({ renderModels: ['crimson-gt'], lifecycle: 'model' });
    await expect(garage.locator('.garage-car-arrival')).toBeHidden();
    await expect(garage.locator('[data-car="crimson-gt"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await stats()).toMatchObject({ sceneChanges: 0, hidden: 0, vehicleMoves: 0, sameCanvas: true });
    expect(await drawingRoad()).toBe(view === 'road');
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`${view}-complete.png`) });
  });
}
