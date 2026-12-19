import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { selectLocale } from './helpers/locale-browser.js';
import { settled } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { launchSurface } from './helpers/race-launch-surface.js';
import { openGarageSection } from './helpers/garage-browser.js';

// Teleports the running race over the line; rivalsFirst finishes every rival ahead (last place).
async function finishRace(page, { rivalsFirst = false, racing = 'RACING' } = {}) {
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText(racing);
  await page.evaluate(rivalsFirst => {
    const race = window.gameplay.race;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
    if (rivalsFirst) for (const rival of race.rivals) rival.finishTime = 1;
  }, rivalsFirst);
  await expect(page.locator('#race-overlay')).toBeVisible();
}
async function assertPodiumLayout(page, testInfo, medalFirst = false) {
  await selectLocale(page, 'zh-TW');
  await finishRace(page, { racing: '比賽中' });
  const stats = page.locator('#result-stats');
  await expect(stats).toContainText('完賽名次徽章（僅展示）');
  await settled(page.locator('.overlay-content'));
  await settled(stats.locator('.result-trophy-art'));
  if (process.env.RESULT_STATS_SHOTS) {
    await page.screenshot({ path: testInfo.outputPath(`${process.env.RESULT_STATS_SHOTS}.png`) });
  }
  const [rank, time, best, badge] = await stats.locator(':scope > div').evaluateAll(nodes => nodes.map(node => {
    const { top, bottom, width } = node.getBoundingClientRect();
    return { top, bottom, width, fits: node.scrollWidth <= node.clientWidth };
  }));
  // A first place shows its rank once, as the laurel emblem; the plain rank
  // cell stays only for screen readers.
  const emblem = await stats.locator('.desktop-result-winning-emblem').boundingBox();
  expect(emblem.height).toBeGreaterThan(40);
  expect(rank.width).toBeLessThanOrEqual(1);
  await expect(stats.locator(':scope > div').first().locator('strong')).toHaveText(/^1\s*\/\s*\d+$/);
  expect(time.top).toBe(best.top);
  expect(time.width).toBeCloseTo(best.width, 0);
  expect(emblem.y + emblem.height).toBeLessThanOrEqual(time.top + 1);
  // The tall touch portrait scoreboard leads with the medal; short landscape phones
  // set it beside time and best; every other layout keeps it after the metrics.
  const viewport = page.viewportSize();
  const shortLandscape = viewport.height <= 500 && viewport.width > viewport.height;
  if (medalFirst) expect(badge.bottom).toBeLessThanOrEqual(time.top);
  else if (shortLandscape) expect(Math.abs(badge.top - time.top)).toBeLessThan(2);
  else expect(badge.top).toBeGreaterThanOrEqual(time.bottom);
  expect([time, best, badge].every(stat => stat.fits)).toBe(true);
  const trophy = await stats.locator('.result-trophy-art').boundingBox();
  const medal = await stats.getByText('金牌', { exact: true }).boundingBox();
  expect(medal.x).toBeGreaterThan(trophy.x + trophy.width);
  await page.locator('#next-button').click({ trial: true });
}

// A native hit target includes the missing triangles at the bevel. Measure glyphs
// and the direction marker inside the opaque face, not just inside the button.
async function expectReadableNextAction(next) {
  await expect(next).toHaveAttribute('data-primary-action', '');
  await expect.poll(() => next.evaluate(button => {
    const face = button.getBoundingClientRect();
    const label = button.firstElementChild;
    const chevron = button.querySelector('.race-launch-chevron').getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(label);
    const rects = [...text.getClientRects()].filter(rect => rect.width && rect.height);
    return {
      readable: rects.length > 0 && rects.every(line =>
        line.left - face.left >= 32 && face.right - line.right >= 32 &&
        line.top - face.top >= 7 && face.bottom - line.bottom >= 7 &&
        chevron.left - line.right >= 7),
      marker: face.right - chevron.right >= 32,
      target: face.width >= 44 && face.height >= 44,
      noPageOverflow: document.documentElement.scrollWidth <= window.innerWidth,
    };
  })).toEqual({ readable: true, marker: true, target: true, noPageOverflow: true });
}

const loseContext = page => page.evaluate(() => {
  window.lostContext = document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context');
  window.lostContext.loseContext();
});

for (const [name, viewport, hasTouch] of [
  ['desktop', { width: 1440, height: 900 }, false],
  ['phone', { width: 390, height: 844 }, true],
  // Landscape splits results into summary | actions (tests/overlay-landscape-fit-browser.spec.js checks no scrolling).
  ['phone landscape', { width: 844, height: 390 }, true],
]) test.describe(`result actions ${name}`, () => {
  test.use({ viewport, hasTouch });

  if (name === 'desktop') test('desktop trial reward leaves 17px above the primary Race again action', async ({ gameplayPage: page }) => {
    await selectLocale(page, 'zh-TW');
    await finishRace(page, { rivalsFirst: true, racing: '比賽中' });
    const reward = page.locator('#result-rewards > .wave3-demo-results');
    const again = page.locator('#again-button');
    await expect(reward).toBeVisible();
    await expect(again).toHaveAttribute('data-primary-action', '');
    await settled(page.locator('.overlay-content'));

    for (const size of [viewport, { width: 1085, height: 728 }]) {
      await page.setViewportSize(size);
      await expect.poll(() => again.evaluate(button => {
        const card = document.querySelector('#result-rewards > .wave3-demo-results');
        return Math.round(button.getBoundingClientRect().top - card.getBoundingClientRect().bottom);
      }), `${size.width}×${size.height}`).toBe(17);
    }

    await again.click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
  });

  test(name === 'phone' ? 'portrait placement badge leads before the aligned podium metrics' : 'podium metrics align above the placement badge',
    async ({ gameplayPage: page }, testInfo) => assertPodiumLayout(page, testInfo, name === 'phone'));

  if (name === 'phone') test('NEXT keeps Traditional Chinese clear of the bevel at narrow widths', async ({ gameplayPage: page }, info) => {
    await selectLocale(page, 'zh-TW');
    await finishRace(page, { racing: '比賽中' });
    await settled(page.locator('#race-overlay .overlay-content'));
    const next = page.locator('#next-button');
    await expect(next).toContainText('下一站');
    for (const size of [viewport, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 820, height: 1180 }]) {
      await page.setViewportSize(size);
      await expectReadableNextAction(next);
      if (process.env.RESULT_STATS_SHOTS && size === viewport) {
        await page.screenshot({ path: info.outputPath('next-zh-TW-390.png'), scale: 'css' });
      }
    }
    await page.setViewportSize({ width: 320, height: 568 });
    const normalHeight = (await next.boundingBox()).height;
    const nameLayout = () => next.evaluate(button => {
      const prefix = button.querySelector('[data-i18n="result.next"]');
      const name = button.querySelector('#next-track');
      const range = document.createRange();
      range.selectNodeContents(name);
      const rows = [...range.getClientRects()].filter(rect => rect.width && rect.height);
      const prefixTop = prefix.getBoundingClientRect().top;
      return { lines: new Set(rows.map(rect => Math.round(rect.top))).size,
        belowPrefix: rows.length > 0 && rows.every(rect => rect.top > prefixTop + 2) };
    });
    await expect(next.locator('#next-track')).toHaveText('霓虹都會');
    await expect.poll(nameLayout).toEqual({ lines: 1, belowPrefix: false });
    // Increase actual text size, not the viewport or page magnification.
    await next.evaluate(button => { button.style.fontSize = `${parseFloat(getComputedStyle(button).fontSize) * 1.5}px`; });
    await expectReadableNextAction(next);
    await expect.poll(nameLayout).toEqual({ lines: 1, belowPrefix: true });
    expect((await next.boundingBox()).height).toBeGreaterThan(normalHeight);
    await next.tap({ trial: true });
  });

  test('NEXT covers Results before closing and waits for the new grid', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(85_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const playFilm = name !== 'phone landscape';
    const start = page.locator('#start-button');
    const startFace = await launchSurface(start);
    const startGlyph = await start.locator('svg path').getAttribute('d');
    if (!playFilm) {
      await page.locator('#settings-button').click();
      await page.locator('[data-settings-section="display"]').click();
      await page.locator('#always-skip-race-prelude').check();
      await page.locator('#settings-close').click();
    }
    const checkFlare = !hasTouch;
    if (checkFlare) {
      await page.locator('#garage-button').click();
      await openGarageSection(page, 'effects');
      const flare = page.locator('[data-skin="launch-flare-white"]');
      await flare.locator('.garage-skin-preview-hitarea').click();
      await flare.getByRole('button', { name: /try/i }).click();
      await expect(flare).toHaveAttribute('data-state', 'equipped');
      await page.locator('#garage-close').click();
    }
    await finishRace(page);
    await page.evaluate(() => {
      const cover = document.querySelector('#track-loading');
      const results = document.querySelector('#race-overlay');
      const countdown = document.querySelector('#countdown');
      const samples = window.nextTrackSamples = { stages: [], flareAges: [], violations: [], oldDraws: 0, firstClose: null };
      let armed = false;
      document.querySelector('#next-button').addEventListener('click', () => { armed = true; }, { capture: true, once: true });
      const { composer } = window.gameScene;
      const render = composer.render;
      composer.render = function (dt) {
        if (armed && !cover.hidden && window.gameplay.race.trackId === 'coast') samples.oldDraws++;
        return render.call(this, dt);
      };
      const append = value => { if (samples.stages.at(-1) !== value) samples.stages.push(value); };
      const observe = () => {
        if (!armed) return;
        const { race } = window.gameplay;
        if (!cover.hidden && cover.dataset.state === 'in' && !samples.stages.includes('loading')) append('loading');
        if (results.hidden && samples.firstClose === null) {
          samples.firstClose = { covered: !cover.hidden, opacity: getComputedStyle(cover).opacity, track: cover.querySelector('.track-loading-name').textContent };
        }
        const film = document.body.hasAttribute('data-race-prelude');
        const digit = !countdown.hidden && /^[123]$/.test(countdown.dataset.step);
        if (!cover.hidden && (film || digit || (race.trackId === 'neon' && race.countdown < 3))) {
          samples.violations.push('pre-race advanced under the loading screen');
        }
        if (film) {
          if (race.countdown !== 3 || digit) samples.violations.push('countdown advanced during the film');
          append('film');
          const flare = window.gameScene.player.getObjectByName('Launch flare burst');
          const age = flare?.material.uniforms.age.value;
          if (flare?.visible && !samples.flareAges.includes(age)) samples.flareAges.push(age);
        }
        if (digit) append(countdown.dataset.step);
      };
      document.querySelector('#world').addEventListener('skyline:race-grid-frame', event => {
        if (armed && event.detail === 'neon') append('grid');
      });
      const observer = new MutationObserver(observe);
      for (const node of [cover, results, countdown, document.body]) {
        observer.observe(node, { attributes: true, attributeFilter: ['hidden', 'data-state', 'data-step', 'data-race-prelude'] });
      }
      const frame = () => {
        observe();
        if (armed && window.gameplay.race.trackId === 'neon' && window.gameplay.race.phase === 'racing') {
          observer.disconnect();
          composer.render = render;
        } else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    const next = page.locator('#next-button');
    await settled(page.locator('#race-overlay .overlay-content'));
    // The Home button can leave the desktop pointer resting over the new Results rail.
    if (!hasTouch) await page.mouse.move(0, 0);
    await expect(next).toHaveAttribute('data-primary-action', '');
    await expectReadableNextAction(next);
    expect(await launchSurface(next)).toEqual(startFace);
    await expect(next.locator('svg:visible path')).toHaveAttribute('d', startGlyph);
    const resting = await next.boundingBox();
    expect(resting.height).toBeGreaterThanOrEqual(44);
    expect(resting.width).toBeGreaterThanOrEqual(44);
    if (checkFlare) {
      await next.hover();
      await expect.poll(async () => (await launchSurface(next)).hover).toBe('brightness(1.16)');
      await expect.poll(() => next.locator('.race-launch-chevron').evaluate(icon => getComputedStyle(icon).transform))
        .toBe('matrix(1, 0, 0, 1, 4, 0)');
      expect(await next.boundingBox()).toEqual(resting);
      await page.mouse.down();
      try {
        await expect.poll(() => next.evaluate(el => getComputedStyle(el, '::after').insetBlockStart)).toBe('4px');
      } finally {
        await page.mouse.move(0, 0);
        await page.mouse.up();
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect.poll(async () => (await launchSurface(next)).animation).toBe('none');
      await next.hover();
      await expect(next.locator('.race-launch-chevron')).toHaveCSS('transform', 'none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    await next[hasTouch ? 'tap' : 'click']();
    await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(25_000) });
    const samples = await page.evaluate(() => window.nextTrackSamples);
    expect(samples.firstClose).toEqual({ covered: true, opacity: '1', track: 'Neon Downtown' });
    expect(samples.oldDraws).toBe(0);
    expect(samples.violations).toEqual([]);
    expect(samples.stages).toEqual(['loading', 'grid', ...(playFilm ? ['film'] : []), '3', '2', '1']);
    if (checkFlare) expect(samples.flareAges.length).toBeGreaterThan(1);
    expect(errors).toEqual([]);
  });

  // WebGL context handling does not depend on the viewport: one phone run each.
  if (name === 'phone') test('a restored graphics context clears the warning so results stay usable', async ({ gameplayPage: page }) => {
    await finishRace(page);
    await loseContext(page);
    await expect(page.locator('#error-message')).toBeVisible();
    await page.evaluate(() => window.lostContext.restoreContext());
    await expect(page.locator('#error-message')).toBeHidden();
    await page.locator('#again-button').click();
    await expect(page.locator('#race-status')).toHaveText('COUNTDOWN');
  });

  if (name === 'phone') test('race again reloads while the graphics context stays lost', async ({ gameplayPage: page }) => {
    await finishRace(page);
    await loseContext(page);
    await expect(page.locator('#error-message')).toBeVisible();
    await Promise.all([page.waitForEvent('load'), page.locator('#again-button').click()]);
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await expect(page.locator('#error-message')).toBeHidden();
  });

  test('finished race brand returns to the lobby without reloading', async ({ gameplayPage: page }) => {
    await finishRace(page, { rivalsFirst: true });
    const labels = page.locator('#result-stats > div > span');
    expect(await labels.count()).toBeGreaterThan(0);
    for (const label of await labels.all()) await expect(label).toHaveCSS('font-size', '10px');
    const origin = await page.evaluate(() => performance.timeOrigin);
    await page.locator('.brand').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'ready');
    await expect(page.locator('#intro')).toBeVisible();
    await expect(page.locator('#race-overlay')).toBeHidden();
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  });

  test('Driving Controls stays enabled and clickable on finished results', async ({ gameplayPage: page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await finishRace(page);
    await page.locator('#settings-button').click();
    const dialog = page.locator('#settings-panel');
    const driving = dialog.locator('#controls-button');
    await expect(dialog).toBeVisible();
    await expect(driving).toBeEnabled();
    await driving.click();
    await expect(driving).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.locator('#controls-panel')).toBeVisible();
    await dialog.locator('[data-settings-section="audio"]').click();
    await expect(dialog.locator('#mute-all')).toBeVisible();
    await driving.click();
    await expect(dialog.locator('#controls-panel')).toBeVisible();
    await page.locator('#settings-close').click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#race-overlay')).toBeVisible();
    await page.locator('#again-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
    expect(errors).toEqual([]);
  });

  test('Race again is a full touch target on pause and results', async ({ gameplayPage: page }) => {
    test.skip(!hasTouch, 'mouse layouts keep the compact link');
    await page.locator('#start-button').click();
    await expect(page.locator('#race-status')).toHaveText('RACING');
    await page.locator('#pause-button').click();
    await settled(page.locator('.overlay-content'));
    await expect(page.locator('#again-button')).toBeVisible();
    expect((await page.locator('#again-button').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator('#resume-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await page.evaluate(() => { const race = window.gameplay.race; race.elapsed = 80; Object.assign(race.player, { distance: race.length - 10, speed: 60 }); });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'finished');
    await expect(page.locator('#race-overlay')).toBeVisible();
    await settled(page.locator('.overlay-content'));
    await expect(page.locator('#again-button')).toBeVisible();
    expect((await page.locator('#again-button').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator('#again-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', /countdown|racing/);
  });

  // Podium NEXT is viewport-independent; its unlock/hidden logic lives in race-results.test.js.
  if (name === 'phone') test('a podium finish offers NEXT straight into the newly unlocked track', async ({ gameplayPage: page }) => {
    // Geometry and navigation, not the finish-cut timing, are under test here.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await finishRace(page);
    const trophy = page.locator('#result-stats .result-trophy-art');
    await expect(trophy).toBeVisible();
    await expect(trophy).toHaveAttribute('src', /trophy-gold@3x\.webp$/);
    await expect(trophy).toHaveJSProperty('naturalWidth', 288);
    await expect(trophy).toHaveJSProperty('naturalHeight', 288);
    await expect(trophy).toHaveAttribute('width', '96');
    await expect(trophy).toHaveAttribute('height', '96');
    // Portrait uses a compact 84px medal above the stats; the 96px markup still
    // declares the native 1x asset size. Check the settled art on both axes.
    await expect.poll(async () => {
      const { width, height } = await trophy.boundingBox();
      return [width, height];
    }).toEqual([84, 84]);
    await expect(page.locator('#result-stats')).toContainText('Placement badge (display only)');
    const next = page.locator('#next-button');
    await expect(next).toBeVisible();
    await expect(next).toContainText('Neon Downtown');
    await next.click();
    await expect(page.locator('#race-status')).toHaveText('COUNTDOWN');
    await expect.poll(() => page.evaluate(() => window.gameplay.race.trackId)).toBe('neon');
    await expect(page.locator('.route-heading')).toHaveText('NEON DOWNTOWN');
    await expect(page.locator('#race-overlay')).toBeHidden();
  });

  // The hidden-NEXT DOM binding is identical in every viewport; landscape also asserts the stacked results.
  if (name === 'phone landscape') test('NEXT stays hidden when the next track is still locked', async ({ gameplayPage: page }) => {
    await finishRace(page, { rivalsFirst: true });
    // Last place of the default grid (eight racers since 43241657); a bare '4' also matched the race time.
    const last = await page.evaluate(() => window.gameplay.race.rivals.length + 1); // settled: the grid is fixed at the start
    expect(last).toBeGreaterThan(3);
    await expect(page.locator('#result-stats')).toContainText(`POSITION${last} / ${last}`);
    await expect(page.locator('#result-stats .result-trophy-art')).toHaveCount(0);
    await expect(page.locator('#next-button')).toBeHidden();
  });
});

// CPU-only renderers can take longer than 250 ms per frame; such frames must still advance the race to its results.
test('a race still reaches its results when every frame is slow', async ({ gameplayPage: page }) => {
  await page.locator('#start-button').click();
  await expect(page.locator('#race-status')).toHaveText('RACING');
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window);
    // One 300 ms stall per frame, shared by every rAF callback in it (the results credit roll runs its own loop).
    let stalledFrame;
    window.requestAnimationFrame = callback => raf(time => { if (time !== stalledFrame) { stalledFrame = time; const end = performance.now() + 300; while (performance.now() < end); } callback(time); });
    const race = window.gameplay.race;
    race.elapsed = 80;
    Object.assign(race.player, { distance: race.length - 10, speed: 60 });
  });
  await expect(page.locator('#race-overlay')).toBeVisible();
});


for (const { name, viewport, segments } of [
  { name: 'book', viewport: { width: 900, height: 700 },
    segments: [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }] },
  { name: 'tabletop', viewport: { width: 620, height: 840 },
    segments: [{ left: 0, top: 0, width: 620, height: 408 }, { left: 0, top: 432, width: 620, height: 408 }] },
]) test.describe(`result actions fold ${name}`, () => {
  test.use({ viewport, hasTouch: true });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(panes => {
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: panes } });
    }, segments);
  });
  test('podium metrics align above the placement badge', async ({ gameplayPage: page }, testInfo) => {
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', name === 'book' ? 'vertical' : 'horizontal');
    await assertPodiumLayout(page, testInfo);
  });
});
