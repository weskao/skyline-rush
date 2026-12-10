import { clickLobbyOption } from './helpers/home-lobby.js';
import { test } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { saveArtifact } from './helpers/artifact.js';
import { ciTimeout } from './helpers/ci.js';

// Real WebGL evidence for .claude/rules/world-tour.md (a rail line bridges the road) and drivable-structures.md:
// the bridge is drawn kerb to kerb on the kit tiers and the fallback, a train crosses it on race time, and the car
// lands on the deck the physics holds it on.
const OUT = process.env.RAIL_BRIDGE_SHOTS || 'artifacts/tokyo-rail-bridge';

async function raceTokyo(page, quality) {
  await page.evaluate(tier => {
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier, preset: 'cinematic', enabled: true }));
  }, quality);
  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await clickLobbyOption(page, '[data-track="tokyo"]');
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).not.toHaveText('READY', { timeout: ciTimeout(15_000) });
  await expect(page.locator('#countdown')).toBeHidden({ timeout: ciTimeout(30_000) });
  await page.evaluate(() => { const { race } = window.gameplay; race.traffic = []; race.pickups = []; race.rings = []; race.rivals = []; });
}
/**
 * Holds the car in `state` every frame; `time` also holds the race clock, so a passing train stands still for the frame.
 * `fall` leaves the vertical speed to the physics (AUTO would drive an unpinned car off the short deck before it lands).
 */
const hold = (page, state, time, fall = false) => page.evaluate(({ state, time, fall }) => {
  cancelAnimationFrame(window.bridgePin);
  const { race } = window.gameplay;
  const pin = () => {
    if (race.phase === 'racing') { Object.assign(race.player, fall ? state : { verticalSpeed: 0, ...state }); if (time !== undefined) race.elapsed = time; }
    window.bridgePin = requestAnimationFrame(pin);
  };
  pin();
}, { state, time, fall });
const frames = (page, count) => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, count);

const VIEWPORTS = [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone-portrait', { width: 390, height: 844 }, true],
  ['phone-landscape', { width: 844, height: 390 }, true],
];

for (const [name, viewport, hasTouch] of VIEWPORTS) test.describe(`tokyo rail bridge ${name}`, () => {
  test.use({ viewport, hasTouch });

  for (const quality of name === 'desktop' ? ['high', 'low'] : ['high']) test(`a rail line bridges the road with a train crossing it (${quality})`, async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(120_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await raceTokyo(page, quality);
    // The first line of the course (the owner's report: the line at about 0.14 km), seen from the approach.
    const line = await page.evaluate(async () => {
      const bridges = await import('/src/tokyo-rail-bridge.ts').catch(() => null);
      if (!bridges) return null; // the capture also runs on the code before the bridge
      const { race } = window.gameplay, bridge = bridges.tokyoRailBridges().find(b => b.at > 100);
      let t = 1;
      while (!(Math.abs(bridges.tokyoLineTrainCentre(bridge, race.layoutSeed, t)) < 3)) t += 1 / 30;
      let empty = t; // a race time with no train on the line, for the landing
      while (!Number.isNaN(bridges.tokyoLineTrainCentre(bridge, race.layoutSeed, empty))) empty += 1;
      return { at: bridge.at, height: bridge.height, time: t, empty };
    });
    await hold(page, { distance: (line?.at ?? 163) - 48, x: 0, speed: 0, altitude: 0 }, line?.time);
    await frames(page, 40);
    await saveArtifact(page, { path: `${OUT}/${name}-${quality}-approach.jpeg`, quality: 72 });
    if (!line) return;
    // Dropped from the air over the bridge: the deck carries the car at the height it is drawn.
    await hold(page, { distance: line.at, x: 0, speed: 0 }, line.empty, true); // first: it replaces the pin that holds altitude 0
    await page.evaluate(height => { window.gameplay.race.player.altitude = height + 1.5; }, line.height);
    await expect.poll(() => page.evaluate(() => window.gameplay.race.player.altitude), { timeout: ciTimeout(15_000) }).toBeCloseTo(line.height, 2);
    await saveArtifact(page, { path: `${OUT}/${name}-${quality}-on-deck.jpeg`, quality: 72 });
    expect(errors).toEqual([]);
  });
});
