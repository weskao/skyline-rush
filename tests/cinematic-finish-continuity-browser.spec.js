import { expect } from '@playwright/test';
import { captureHooks, test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

for (const { type, viewport, segments } of [
  { type: 'desktop', viewport: { width: 1180, height: 780 } },
  { type: 'tabletop fold', viewport: { width: 620, height: 840 }, segments: [
    { left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 },
  ] },
]) {
  test.describe(type, () => {
    test.use({ viewport, lowGraphics: false });
    test('Results keeps the last live finish camera after a missed frame', async ({ page, gameplayURL }, info) => {
      test.setTimeout(ciTimeout(135_000));
      await page.addInitScript(segments => {
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
        localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
        if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
        window.finishContinuity = [];
      }, segments);
      await page.route(url => url.pathname === '/src/presentation.ts', async route => {
        const response = await route.fetch(), source = await response.text();
        const gate = 'const gate = finishMode === "cinematic" ? FINISH_CAMERA_SECONDS : 0.6;';
        const roles = 'state.halfwayStarted = milestone.started;';
        expect(source).toContain(gate);
        expect(source).toContain(roles);
        // Make one finish frame late, naturally reaching Results without touching the game clock.
        const body = source.replace(gate, gate + `
          if (completed && finishMode === 'cinematic' && finish < 3.5) {
            if (finish < 2.8) elapsedFrameTime = Math.min(elapsedFrameTime, 2.8 - finish);
            else elapsedFrameTime = window.finishContinuity.some(frame => frame.time >= 2799.9) ? .8 : 0;
          }`).replace(roles, roles + `
          window.finishFrameRole = state.results ? 'results' : 'film';`);
        await route.fulfill({ response, body });
      });
      await page.route(url => url.pathname === '/src/world-cinematic-frames.ts', async route => {
        const response = await route.fetch(), source = await response.text();
        const anchor = 'return render(finish, finishMs, () => gradeFinish(race, finish.shot, finish.progress, submit), player, finishPane);';
        expect(source).toContain(anchor);
        await route.fulfill({ response, body: source.replace(anchor, `return render(finish, finishMs, () => {
          const submitted = gradeFinish(race, finish.shot, finish.progress, submit);
          const world = new Vector3(0, .65, 0).applyMatrix4(player.matrixWorld).project(camera);
          const local = camera.position.clone().sub(player.position);
          window.finishContinuity.push({ time: finishMs, role: window.finishFrameRole, shot: finish.shot, relative: local.toArray(),
            q: camera.quaternion.toArray(), fov: camera.fov, ndc: world.toArray() });
          return submitted;
        }, player, finishPane);`) });
      });
      await captureHooks(page);
      await page.goto(gameplayURL);
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await page.locator('#start-button').click();
      await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(35_000) });
      const official = await page.evaluate(async () => {
        const { finishRace } = await import('/src/race-finish.js');
        const race = window.gameplay.race;
        for (const rival of race.rivals) rival.finishTime = 55;
        race.elapsed = 79.68;
        Object.assign(race.player, { distance: race.length, speed: 60 });
        if (race.course) race.course.cars.get('YOU').travel.finished = true;
        finishRace(race, race.length - 10, 1 / 60);
        return structuredClone(race.result);
      });
      await expect(page.locator('#race-overlay')).toBeVisible({ timeout: ciTimeout(30_000) });
      await expect(page.locator('#skip-finish-cinematic')).toBeHidden();
      await page.waitForFunction(() => window.finishContinuity.filter(x => x.role === 'results').length >= 2);
      const { views, result } = await page.evaluate(() => ({ views: window.finishContinuity, result: window.gameplay.race.result }));
      expect(result).toEqual(official);
      const resultsIndex = views.findIndex(x => x.role === 'results');
      expect(resultsIndex).toBeGreaterThan(1);
      const prior = views[resultsIndex - 1], firstResult = views[resultsIndex], secondResult = views[resultsIndex + 1];
      expect(prior.time).toBeGreaterThanOrEqual(2799.9);
      expect(prior.time).toBeLessThan(3499);
      expect(firstResult.shot).toBe('21-post-race');
      expect(firstResult.time).toBe(prior.time);
      expect(prior.shot).toBe(firstResult.shot);
      const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
      await info.attach('finish-continuity', { body: JSON.stringify({ prior, firstResult, secondResult, official }), contentType: 'application/json' });
      expect(secondResult.shot).toBe(firstResult.shot);
      expect(distance(secondResult.relative, firstResult.relative)).toBeLessThan(.001);
      expect(distance(secondResult.ndc, firstResult.ndc)).toBeLessThan(.001);
      const dot = Math.abs(prior.q.reduce((sum, x, i) => sum + x * firstResult.q[i], 0));
      expect(distance(prior.relative, firstResult.relative)).toBeLessThan(1.0);
      expect(Math.acos(Math.min(1, dot)) * 2).toBeLessThan(.25);
      expect(firstResult.ndc.slice(0, 2).every(n => Math.abs(n) < .95)).toBe(true);
      await page.screenshot({ path: info.outputPath('results-on-last-live-frame.png') });
    });
  });
}
