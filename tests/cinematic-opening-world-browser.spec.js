import { sceneHooks, test } from './helpers/gameplay-browser.js';
import { expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { installWorldBeatProbe, inFrame } from './helpers/world-beat-probe.js';
import { tokyoLineTrainCentre, tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { openingSceneTime, overtakenRival } from '../src/cinematic-world-beats.ts';
import { TOKYO_RAIL } from '../src/tokyo-layout.ts';

// The opening's world beats, as drawn: a line train crossing the Tokyo wide, a rival the NITRO run overtakes.
test.use({ startupSeen: false, cinematicSeen: false });

const LAYOUTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  'phone portrait': { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  'fold book': { viewport: { width: 900, height: 700 },
    segments: [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }] },
};
const ROWS = tokyoRailBridges(), SEED = 7007, STATION = TOKYO_RAIL.from - 4;

for (const [name, { segments, ...device }] of Object.entries(LAYOUTS)) {
  test.describe(name, () => {
    test.use(device);
    test(`the Tokyo wide shows a passing train and the NITRO run overtakes a rival (${name})`, async ({ page, gameplayURL }) => {
      test.setTimeout(ciTimeout(150_000));
      await installWorldBeatProbe(page.context());
      await sceneHooks(page);
      if (segments) await page.addInitScript(panes => { Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: panes } }); }, segments);
      await page.goto(gameplayURL);
      await page.getByRole('button', { name: 'Enter game', exact: true }).click({ timeout: ciTimeout(90_000) });
      const overlay = page.locator('#cinematic-opening');
      await expect(overlay).toBeVisible({ timeout: ciTimeout(30_000) });
      await expect(overlay).toBeHidden({ timeout: ciTimeout(60_000) });
      const beats = await page.evaluate(() => window.__worldBeats ?? []);

      // The train: drawn where the pure function of (seed, film scene time) puts it, in frame, and moving.
      const wide = beats.filter(beat => beat.shot === '06-tokyo-night');
      expect(wide.length, 'frames of the Tokyo wide were drawn').toBeGreaterThan(1);
      const seen = wide.map(beat => {
        const train = beat.trains.find(t => t.cars.some(inFrame));
        if (!train) return null;
        expect(train.at).toBeCloseTo(tokyoLineTrainCentre(ROWS[train.index], SEED, openingSceneTime(beat.elapsed)), 3);
        return train.at;
      });
      expect(seen.every(at => at !== null), `a train is in frame in every frame of the wide: ${JSON.stringify(seen)}`).toBe(true);
      expect(Math.abs(seen.at(-1) - seen[0]), 'the train runs through the wide').toBeGreaterThan(2);

      // The rival: the staged car is drawn ahead, in frame, and never on top of the player.
      const run = beats.filter(beat => /^0(7|8)-/.test(beat.shot));
      const staged = run.map(beat => {
        const want = overtakenRival(STATION, (beat.elapsed - 7900) / 1000).distance;
        return beat.cars.find(car => Math.abs(car.distance - want) < .01);
      });
      expect(staged.every(Boolean), 'the staged rival is drawn on every frame of the station run').toBe(true);
      expect(staged.some(car => inFrame(car.ndc)), 'and the camera sees it').toBe(true);
      for (const car of staged) expect(car.gap, 'never inside the player car').toBeGreaterThan(4);

      // Cleanup: once Home takes over, rival 0 is back on its showcase pose, not the station run.
      await expect.poll(() => page.evaluate(() => window.gameScene.rivals[0].userData.roadDistance))
        .not.toBeGreaterThanOrEqual(STATION);
    });
  });
}
