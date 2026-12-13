import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

test('Tokyo draws the moving rail line on the first grid frame and carries it through GO', async ({ page, gameplayURL }) => {
  test.setTimeout(ciTimeout(90_000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await captureHooks(page);
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
    localStorage.setItem('skyline-rush-tutorial-completed', '1');
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['tokyo']));
    localStorage.setItem('skyline-rush-music', 'off');
  });
  await page.goto(`${gameplayURL}?raced=tokyo&perf=deep&seed=12345`, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await page.waitForFunction(() => window.gameplay?.race.trackId === 'tokyo' && window.gameScene?.renderer, null, { timeout: ciTimeout(20_000) });
  await page.evaluate(async () => {
    const { tokyoRailBridges, tokyoLineTrainCentre } = await import('/src/tokyo-rail-bridge.ts');
    const { composer, scene, renderer } = window.gameScene;
    const render = composer.render.bind(composer), line = tokyoRailBridges()[0];
    window.gridFrames = [];
    composer.render = (...args) => {
      const result = render(...args), race = window.gameplay.race;
      if (race.phase !== 'countdown' && race.phase !== 'racing') return result;
      if (window.gridFrames.at(-1)?.phase === 'racing') return result;
      const time = race.phase === 'countdown' ? -race.countdown : race.elapsed;
      scene.traverse(node => {
        if (node.userData.tokyoLine?.index !== line.index) return;
        window.gridFrames.push({
          phase: race.phase, time, elapsed: race.elapsed, x: race.player.x, distance: race.player.distance,
          metres: node.userData.tokyoLine.at, expected: tokyoLineTrainCentre(line, race.layoutSeed, time),
          draws: renderer.info.render.calls,
        });
      });
      return result;
    };
  });
  await page.locator('#start-button').click();
  await page.keyboard.down('ArrowRight');
  if (process.env.TOKYO_COUNTDOWN_SHOTS) {
    await expect.poll(() => page.evaluate(() => window.gridFrames.length)).toBeGreaterThan(0);
    await page.screenshot({ path: `${process.env.TOKYO_COUNTDOWN_SHOTS}/tokyo-countdown.png` });
  }
  await expect.poll(() => page.evaluate(() => window.gridFrames.at(-1)?.phase), { timeout: ciTimeout(30_000) }).toBe('racing');
  await page.keyboard.up('ArrowRight');
  const samples = await page.evaluate(() => window.gridFrames);
  const grids = samples.slice(0, -1), first = grids[0], go = samples.at(-1);
  // Slow software WebGL may draw only the first countdown frame before GO.
  expect(first?.time).toBe(-3);
  expect(go.metres).not.toBeCloseTo(first.metres, 5);
  for (const frame of grids) {
    expect(frame.elapsed).toBe(0);
    expect(frame.x).toBe(first.x);
    expect(frame.distance).toBe(first.distance);
  }
  expect(go.elapsed).toBe(0);
  for (const frame of samples) {
    expect(frame.draws).toBeGreaterThan(0);
    expect(frame.metres).toBeCloseTo(frame.expected, 5);
  }
  expect(errors).toEqual([]);
});
