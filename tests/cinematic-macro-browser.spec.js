import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

test.use({ startupSeen: false, cinematicSeen: false, lowGraphics: false, viewport: { width: 1440, height: 900 } });

test('the ignition close-up douses the platform rims only for that live shot', async ({ page, gameplayURL }, info) => {
  test.setTimeout(ciTimeout(105_000));
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'medium', enabled: true, comfortable: false }));
    window.holdStudioFilmAt = 920;
    window.studioRimNodes = [];
    window.studioRimFrames = {};
  });
  // Hold a frame for optical inspection. The ordinary opening tests run the real clock.
  await page.route(url => url.pathname === '/src/cinematic-opening-clock.ts', async route => {
    const response = await route.fetch(), source = await response.text(), anchor = 'at(now) {';
    const watchdog = 'remaining(now) {';
    expect(source).toContain(anchor);
    expect(source).toContain(watchdog);
    // Screenshot capture can exceed the real watchdog window while this test intentionally holds a shot.
    // Give the watchdog the same controlled time; ordinary playback is tested with its real clock.
    await route.fulfill({ response, body: source
      .replace(anchor, anchor + ' return previous + window.holdStudioFilmAt;')
      .replace(watchdog, watchdog + ' now = started + window.holdStudioFilmAt;') });
  });
  await page.route(url => url.pathname === '/src/garage-stage.ts', async route => {
    const response = await route.fetch(), source = await response.text(), anchor = 'scene.add(rim);';
    expect(source).toContain(anchor);
    await route.fulfill({ response, body: source.replace(anchor, anchor + ' window.studioRimNodes.push(rim);') });
  });
  await page.route(url => url.pathname === '/src/world-cinematic-frames.ts', async route => {
    const response = await route.fetch(), source = await response.text();
    const anchor = 'return practical.draw(opening.shot, opening.progress, submit,';
    expect(source).toContain(anchor);
    await route.fulfill({ response, body: source.replace(anchor, `return practical.draw(opening.shot, opening.progress, () => {
      const result = submit();
      window.studioRimFrames[opening.shot] = window.studioRimNodes.slice(-2).map(rim => rim.visible);
      return result;
    },`) });
  });
  await page.goto(gameplayURL);
  await page.getByRole('button', { name: 'Enter game', exact: true }).click();
  await page.waitForFunction(() => window.studioRimFrames['01-awakening'], null, { timeout: ciTimeout(30_000) });
  const ignition = await page.evaluate(() => window.studioRimFrames['01-awakening']);
  await page.screenshot({ path: info.outputPath('actual-ignition.jpg'), quality: 90 });
  expect(ignition).toEqual([false, false]);
  expect(await page.evaluate(() => window.studioRimNodes.slice(-2).map(rim => rim.visible))).toEqual([true, true]);

  const light = page.locator('#cinematic-opening .cinematic-cut-light');
  const opacity = () => light.evaluate(node => Number(getComputedStyle(node).opacity));
  const seek = ms => page.evaluate(value => { window.holdStudioFilmAt = value; }, ms);
  await seek(1700);
  await page.waitForFunction(() => window.studioRimFrames['02-wheel-detail'], null, { timeout: ciTimeout(22_000) });
  expect(await page.evaluate(() => window.studioRimFrames['02-wheel-detail'])).toEqual([true, true]);
  await expect.poll(opacity).toBe(0);

  // The first authored dip now marks the showroom-to-Tokyo cut.
  await seek(5530);
  await expect.poll(opacity).toBeGreaterThan(.2);
  const outgoing = await opacity();
  await seek(5600);
  await expect.poll(opacity).toBeGreaterThan(outgoing);
  const peak = await opacity();
  expect(peak).toBeLessThan(1);
  await expect(page.locator('#cinematic-opening button')).toBeVisible();
  await seek(5690);
  await expect.poll(opacity).toBeLessThan(peak);
  expect(await opacity()).toBeGreaterThan(0);
  await seek(5900);
  await expect.poll(opacity).toBe(0);
  // Jump past the strongest part of the edit after showing only its faint outgoing edge.
  await seek(5460);
  await expect.poll(opacity).toBeCloseTo(.009, 2);
  await seek(5835);
  await expect(page.locator('#cinematic-opening')).toHaveAttribute('data-shot', '05-launch');
  await expect.poll(opacity).toBeCloseTo(.44, 2);
  await seek(5895);
  await expect.poll(opacity).toBeCloseTo(.144, 2);
  await seek(5975);
  await expect.poll(opacity).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-button')).toBeFocused();
});
