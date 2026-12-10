import { expect, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { test } from './helpers/gameplay-browser.js';

// Every Home track presents the complete player car clear of the Home panels (track-showcase.md:
// "never hide or shrink the player"). Curated landmark tracks once skipped the automatic fit, so the
// car sat behind the Start deck on desktop/landscape and left Tokyo's portrait frame entirely.
// HOME_HERO_TRACKS=coast,tokyo,... widens the run; MOTORSPORT_VISUAL=1 saves screenshots.
const TRACKS = process.env.HOME_HERO_TRACKS?.split(',') ?? ['coast', 'tokyo', 'alpine', 'spiral', 'frostbite-canyon'];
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
    const measure = () => page.evaluate(async panels => {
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
      if (behind) failures.push('car is behind the camera');
      if (car.left < 0 || car.top < 0 || car.right > innerWidth || car.bottom > innerHeight) failures.push('car leaves the viewport');
      return { car, width: car.right - car.left, failures };
    }, PANELS);
    let shot;
    try {
      await expect.poll(async () => (shot = await measure()).failures, { timeout: ciTimeout(30_000) }).toEqual([]);
    } finally {
      if (shot) await info.attach(`${track}-${name}.json`, { body: JSON.stringify(shot), contentType: 'application/json' });
      if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`${track}-${name}.png`), scale: 'css', animations: 'disabled' });
    }
  });
});
