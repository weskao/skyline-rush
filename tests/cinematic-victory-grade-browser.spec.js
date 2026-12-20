import { writeFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';
import { replaceFrameHook } from './helpers/film-probe.js';

test.use({ lowGraphics: false, viewport: { width: 1180, height: 780 } });

for (const wins of [true, false]) {
  test(`live post-race grade: ${wins ? 'first place warms' : 'non-winner stays neutral'}`, async ({ page, gameplayURL }, info) => {
    test.setTimeout(ciTimeout(120_000));
    await page.addInitScript(() => {
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
      localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
      window.finishGradeFrames = [];
    });
    await captureHooks(page);
    await page.route(url => url.pathname === '/src/world-cinematic-frames.ts', async route => {
      const response = await route.fetch(), source = await response.text();
      const anchor = 'return gradeFinish(finishRace, finish.shot, finish.progress, finishSubmit);';
      // Observe the actual composer submit, not the DOM overlay's separate celebration palette.
      await route.fulfill({ response, body: replaceFrameHook(source, anchor, `
        const lens = window.gameScene.composer.passes.find(p => p.uniforms?.tint);
        const tint = () => lens.uniforms.tint.value.toArray();
        const before = tint();
        const output = gradeFinish(finishRace, finish.shot, finish.progress, () => {
          const live = tint(), submitted = finishSubmit();
          window.finishGradeFrames.push({
            shot: finish.shot, progress: finish.progress, before, live,
            resultsVisible: !document.querySelector('#race-overlay').hidden
          });
          return submitted;
        });
        window.finishGradeFrames.at(-1).restored = tint();
        return output;
      `) });
    });
    await page.goto(gameplayURL);
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await page.locator('#start-button').click();
    await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(35_000) });
    const official = await page.evaluate(async wins => {
      const { finishRace, crossedFinishLine } = await import('/src/race-finish.js');
      const race = window.gameplay.race;
      const skip = document.querySelector('#skip-finish-cinematic');
      const observer = new MutationObserver(() => {
        if (skip.hidden) return;
        observer.disconnect();
        const canvas = document.querySelector('canvas.victory-confetti');
        window.finishCelebration = {
          resultsHidden: document.querySelector('#race-overlay').hidden,
          confetti: !!canvas && !canvas.hidden && canvas.width > 0,
        };
      });
      observer.observe(skip, { attributes: true, attributeFilter: ['hidden'] });
      for (const rival of race.rivals) rival.finishTime = wins ? null : 55;
      race.elapsed = 79.68;
      Object.assign(race.player, { distance: race.length, speed: 60 });
      finishRace(race, race.length - 10, 1 / 60);
      return { result: structuredClone(race.result), wasRoute: crossedFinishLine(race.result) };
    }, wins);
    expect(official.wasRoute).toBe(true);
    if (wins) expect(official.result.position).toBe(1);
    else expect(official.result.position).toBeGreaterThan(1);
    await expect(page.locator('#race-overlay')).toBeVisible({ timeout: ciTimeout(25_000) });
    expect(await page.evaluate(() => window.finishCelebration)).toEqual({ resultsHidden: true, confetti: wins });
    await expect.poll(() => page.evaluate(() => window.finishGradeFrames.some(frame => frame.resultsVisible)), { timeout: ciTimeout(18_000) }).toBe(true);
    expect(await page.evaluate(() => window.gameplay.race.result)).toEqual(official.result);
    const frames = await page.evaluate(() => window.finishGradeFrames);
    expect(official.result.time).toBe(79.68);
    expect(frames.some(frame => frame.shot === '20-finish-line')).toBe(true);
    const held = frames.find(frame => frame.resultsVisible && frame.shot === '21-post-race');
    expect(held).toBeDefined();
    for (const frame of frames) {
      expect(frame.restored).toEqual(frame.before);
      if (!wins || frame.shot !== '21-post-race') expect(frame.live).toEqual(frame.before);
    }
    if (wins) {
      // The results background retains the same grade as the last actually rendered camera frame.
      expect(held.live[0]).toBeGreaterThan(held.before[0]);
      expect(held.live[2]).toBeLessThan(held.before[2]);
      const lastFrame = frames.findLast(frame => !frame.resultsVisible);
      expect(held.live).toEqual(lastFrame.live);
    }
    writeFileSync(info.outputPath('actual-grade.json'), JSON.stringify({ official, frames }, null, 2));
    await page.screenshot({ path: info.outputPath('results-live.png') });
  });
}
