import { writeFileSync } from 'node:fs';
import { expect, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';
import { HERO_PREVIEWS } from '../src/track-preview.ts';

// Every Home track presents the complete player car clear of the Home panels (track-showcase.md:
// "never hide or shrink the player"). Curated landmark tracks once skipped the automatic fit, so the
// car sat behind the Start deck on desktop/landscape and left Tokyo's portrait frame entirely.
// HOME_HERO_TRACKS=coast,tokyo,... widens the run; MOTORSPORT_VISUAL=1 saves screenshots.
const TRACKS = process.env.HOME_HERO_TRACKS?.split(',') ?? ['coast', 'tokyo', 'alpine', 'coastal', 'spiral', 'frostbite-canyon'];
const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  portrait: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  landscape: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};
const PANELS = ['.topbar', '.home-intro-topbar', '.lobby-setup', '.lobby-race-heading', '#race-mode-picker',
  '#home-mode-preview', '#daily-card', '#showcase-camera-dock', '.intro-actions', '#start-button', '.intro-wordmark'];

for (const [name, options] of Object.entries(VIEWPORTS)) test.describe(name, () => {
  test.use(options);
  for (const track of TRACKS) test(`${track}: the complete player car stays clear of every Home panel`, async ({ page, gameplayPage }, info) => {
    test.setTimeout(ciTimeout(90_000));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(id => localStorage.setItem('skyline-rush-last-track', id), track);
    await gameplayPage.reload();
    await waitForHome(page);
    await waitForWorldFrame(page);
    // A Coming Soon track draws its own stage over the last raceable track (upcoming-showcase.ts).
    await expect.poll(() => page.evaluate(() => window.gameScene.upcoming.activeTrack ?? window.gameplay.race.trackId)).toBe(track);
    // The hero (desktop, portrait) frames the landmark behind the car and the field following it.
    // Coastal's lighthouse is shown whole, top included, in every orientation (other towers may crop on purpose).
    const hero = name !== 'landscape', whole = track === 'coastal';
    const landmark = whole || hero && HERO_PREVIEWS[track]?.heroDistance ? HERO_PREVIEWS[track].landmark : null;
    // A chaseOnly track keeps the driving camera, so the hero's car scale does not apply.
    const closeUp = hero && !HERO_PREVIEWS[track]?.chaseOnly;
    const measure = () => page.evaluate(async ({ panels, hero, landmark, whole, closeUp }) => {
      const { camera, upcoming } = window.gameScene, host = upcoming.modelHost ?? undefined, player = host?.car ?? window.gameScene.player;
      const { createCarBounds } = await import('/src/car-bounds.ts');
      const { projectedCarBounds } = createCarBounds(camera.clone(), camera, window.gameScene.player, () => window.gameScene.player.getObjectByName('Airflow showcase'));
      const look = camera.getWorldDirection(camera.position.clone()).add(camera.position);
      const b = projectedCarBounds(camera.position, look, true, host, camera.fov, true);
      const car = { left: (1 + b.minX) * innerWidth / 2, right: (1 + b.maxX) * innerWidth / 2,
        top: (1 - b.maxY) * innerHeight / 2, bottom: (1 - b.minY) * innerHeight / 2 };
      const behind = player.getWorldPosition(camera.position.clone()).project(camera).z >= 1;
      const covered = panels.flatMap(selector => [...document.querySelectorAll(selector)].map(node => {
        const style = getComputedStyle(node), r = node.getBoundingClientRect();
        if (style.visibility !== 'visible' || style.display === 'none' || !r.width || !r.height) return null;
        const w = Math.min(car.right, r.right) - Math.max(car.left, r.left), h = Math.min(car.bottom, r.bottom) - Math.max(car.top, r.top);
        return w > 2 && h > 2 ? `${selector} covers ${Math.round(w)}x${Math.round(h)} px` : null;
      })).filter(Boolean);
      const failures = [...covered];
      // Coast's scale: the car fills most of the camera bay right of the setup panel, and the portrait width.
      const setup = document.querySelector('.lobby-setup')?.getBoundingClientRect();
      const bay = innerWidth > innerHeight && setup?.width ? innerWidth - setup.right : innerWidth;
      const scale = (car.right - car.left) / bay;
      if (closeUp && scale < (innerWidth > innerHeight ? .5 : .75)) failures.push(`car fills ${scale.toFixed(2)} of the bay`);
      const ndc = camera.position.clone();
      const rivals = window.gameScene.rivals.filter(r => r.visible && (r.getWorldPosition(ndc).project(camera),
        ndc.z < 1 && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1)).length;
      if (hero && !upcoming.activeTrack && rivals < 2) failures.push(`${rivals + 1} cars in frame`);
      let mark;
      if (landmark) {
        const { inspectLandmarks } = await import('/src/world-landmark-inspection.js'), meshes = [];
        window.gameScene.scene.traverse(o => { if (o.userData.landmarkKind === landmark && o.visible) meshes.push(o); });
        mark = inspectLandmarks(window.gameScene.scene, camera, meshes)[0];
        if (!mark?.inFront || mark.maxX < -.5 || mark.minX > 1 || mark.minY > 1 || mark.unobstructed <= .6)
          failures.push(`${landmark} not framed: ${JSON.stringify(mark)}`);
        if (whole && mark && (mark.minX < -1 || mark.maxX > 1 || mark.maxY > 1))
          failures.push(`${landmark} leaves the viewport: ${JSON.stringify(mark)}`);
        // Wide screens paint an opaque top bar: inside the viewport is not enough there.
        const bar = innerWidth >= 1200 ? document.querySelector('.topbar').getBoundingClientRect().bottom : 0;
        if (whole && mark && (1 - mark.maxY) * innerHeight / 2 < bar)
          failures.push(`${landmark} top is under the top bar: ${JSON.stringify(mark)}`);
      }
      if (behind) failures.push('car is behind the camera');
      if (car.left < 0 || car.top < 0 || car.right > innerWidth || car.bottom > innerHeight) failures.push('car leaves the viewport');
      return { car, width: car.right - car.left, scale, rivals, mark, failures };
    }, { panels: PANELS, hero, landmark, whole, closeUp });
    let shot;
    try {
      await expect.poll(async () => (shot = await measure()).failures, { timeout: ciTimeout(30_000) }).toEqual([]);
    } finally {
      if (shot) await info.attach(`${track}-${name}.json`, { body: JSON.stringify(shot), contentType: 'application/json' });
      if (process.env.MOTORSPORT_VISUAL && shot) writeFileSync(info.outputPath(`${track}-${name}.json`), JSON.stringify(shot));
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`${track}-${name}.png`), scale: 'css', animations: 'disabled' });
    }
  });
});
