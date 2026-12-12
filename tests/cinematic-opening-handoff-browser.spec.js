import { test } from './helpers/gameplay-browser.js';
import { expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { installFilmProbe, frameDifference } from './helpers/film-probe.js';

// The join contract: the film's last submitted frame and Home's first share camera, lens, view, viewport and car pose.
test.use({ startupSeen: false, cinematicSeen: false });

const LAYOUTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  'phone portrait': { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  'phone landscape': { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  'fold book': { viewport: { width: 900, height: 700 },
    segments: [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }] },
  'fold tabletop': { viewport: { width: 620, height: 840 },
    segments: [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }] },
};

for (const [name, { segments, ...device }] of Object.entries(LAYOUTS)) {
  test.describe(name, () => {
    test.use(device);
    test(`the film's last frame is Home's first frame (${name})`, async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(150_000));
      await installFilmProbe(page.context());
      if (segments) await page.addInitScript(panes => { Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: panes } }); }, segments);
      await page.goto(gameplayURL);
      await page.getByRole('button', { name: 'Enter game', exact: true }).click({ timeout: ciTimeout(90_000) });
      const overlay = page.locator('#cinematic-opening');
      await expect(overlay).toBeVisible({ timeout: ciTimeout(30_000) });
      await expect(overlay).toBeHidden({ timeout: ciTimeout(60_000) });
      await page.waitForFunction(() => {
        const frames = window.__filmFrames, last = frames.findLastIndex(frame => frame.film);
        return last >= 0 && frames.length > last + 1;
      }, null, { timeout: ciTimeout(20_000) });
      const [film, home] = await page.evaluate(() => {
        const frames = window.__filmFrames, last = frames.findLastIndex(frame => frame.film);
        return [frames[last], frames[last + 1]];
      });
      expect(film.shot).toBe('12-main-menu');
      expect(film.car, 'the featured car is the one Home shows').not.toBeNull();
      const join = frameDifference(film, home);
      console.log(`[handoff] ${name} ${JSON.stringify(join)}`);
      await info.attach('handoff.json', { body: JSON.stringify({ layout: name, join }), contentType: 'application/json' });
      // Float noise only: a millimetre, a hundredth of a degree or a thousandth of the frame would be a visible seam.
      expect(join.viewport).toBe(0);
      expect(join.fovDegrees).toBeLessThanOrEqual(1e-6);
      expect(join.view).toBeLessThanOrEqual(1e-6);
      expect(join.projection).toBeLessThanOrEqual(1e-6);
      expect(join.eyeMetres).toBeLessThanOrEqual(1e-3);
      expect(join.turnDegrees).toBeLessThanOrEqual(1e-2);
      expect(join.carPose).toBeLessThanOrEqual(1e-3);
    });
  });
}
