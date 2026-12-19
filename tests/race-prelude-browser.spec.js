import { expect } from '@playwright/test';
import { test } from './helpers/gameplay-browser.js';
import { ciTimeout } from './helpers/ci.js';

const film = page => page.getByRole('button', { name: 'Skip pre-race cinematic' });
const clock = page => page.locator('#countdown');
const start = page => page.locator('#start-button').click();
const hud = ['.topbar', '#live-speedometer', '#fuel-meter', '#race-info'];
async function expectFilmHudHidden(page, touch = false) {
  for (const selector of [...hud, ...(touch ? ['#touch-controls'] : [])]) await expect(page.locator(selector)).toBeHidden();
}

async function watchFirstDigit(page, touch = false) {
  await clock(page).waitFor({ state: 'attached' });
  await page.evaluate(selectors => {
    const countdown = document.querySelector('#countdown');
    const number = document.querySelector('#countdown-number');
    window.firstPreludeDigit = null;
    window.firstPreludeHud = null;
    const visible = node => node && !node.hidden && getComputedStyle(node).visibility === 'visible' && !!node.getClientRects().length;
    const observer = new MutationObserver(() => {
      if (document.body.hasAttribute('data-race-prelude')) {
        const skip = document.querySelector('#skip-race-prelude');
        if (visible(skip) && !window.firstPreludeHud) {
          const detachedArtwork = [...document.querySelectorAll('.toolbar button img[data-loaded="true"]')]
            .filter(image => visible(image) && !visible(image.closest('button')))
            .map(image => image.closest('button').id);
          window.firstPreludeHud = { hud: selectors.map(selector => !!visible(document.querySelector(selector))),
            clock: !!visible(countdown), touchHint: [...skip.querySelectorAll('.race-prelude-touch')].find(visible)?.textContent.trim(),
            detachedArtwork };
        }
        return;
      }
      if (!visible(countdown) || !/^[123]$/.test(number.textContent)) return;
      window.firstPreludeDigit = { digit: number.textContent, hud: selectors.map(selector => !!visible(document.querySelector(selector))) };
      observer.disconnect();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-race-prelude'] });
    observer.observe(countdown, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'data-step'] });
  }, [...hud, ...(touch ? ['#touch-controls'] : [])]);
}
async function expectRestoredCountdown(page, touch = false) {
  await expect.poll(() => page.evaluate(() => window.firstPreludeDigit), { timeout: ciTimeout(18_000) })
    .toEqual({ digit: '3', hud: Array(hud.length + Number(touch)).fill(true) });
}

test('the pre-race film owns focus before the ordinary 3–2–1 countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(100_000));
  await page.evaluate(selectors => {
    window.preludeCountdownSamples = [];
    window.firstPreludeFilm = null;
    const number = document.querySelector('#countdown-number');
    const track = () => {
      if (document.body.hasAttribute('data-race-prelude')) {
        if (!window.firstPreludeFilm) {
          const skip = document.querySelector('#skip-race-prelude');
          const visible = node => node && !node.hidden && getComputedStyle(node).visibility === 'visible' && !!node.getClientRects().length;
          window.firstPreludeFilm = {
            film: !!visible(skip), focused: document.activeElement === skip,
            hud: selectors.map(selector => !!visible(document.querySelector(selector))),
            countdownHidden: !visible(document.querySelector('#countdown')), countdown: window.gameplay.race.countdown,
          };
        }
        return;
      }
      if (document.querySelector('#countdown').hidden) return;
      const value = number.textContent;
      if (['3', '2', '1'].includes(value) && value !== window.preludeCountdownSamples.at(-1)) window.preludeCountdownSamples.push(value);
    };
    new MutationObserver(track).observe(document.body, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['data-race-prelude', 'hidden', 'data-step'],
    });
  }, hud);
  await watchFirstDigit(page);
  await start(page);
  // Sample the same live film frame, rather than serially polling across its end.
  await expect.poll(() => page.evaluate(() => window.firstPreludeFilm), { timeout: ciTimeout(25_000) })
    .toEqual({ film: true, focused: true, hud: Array(hud.length).fill(false), countdownHidden: true, countdown: 3 });
  await expect(film(page)).toBeHidden({ timeout: ciTimeout(16_000) });
  await expectRestoredCountdown(page);
  await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(12_000) });
  expect(await page.evaluate(() => window.preludeCountdownSamples)).toEqual(['3', '2', '1']);
});

test('Escape skips the film, not the countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(85_000));
  await watchFirstDigit(page);
  await start(page);
  await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
  await expect(clock(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(film(page)).toBeHidden();
  await expectRestoredCountdown(page);
});

test('choosing first-person during the film releases directly into the ordinary countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(85_000));
  await watchFirstDigit(page);
  await page.evaluate(() => window.addEventListener('keydown', event => {
    if (event.code === 'KeyC') window.cameraKeyDuringPrelude = document.body.hasAttribute('data-race-prelude');
  }, { capture: true }));
  await start(page);
  await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
  await page.keyboard.press('c');
  await expect.poll(() => page.evaluate(() => window.cameraKeyDuringPrelude)).toBe(true);
  await expect(page.locator('#camera-button')).toHaveAttribute('aria-pressed', 'true');
  const stillBlocking = await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(document.body.hasAttribute('data-race-prelude'))))));
  expect(stillBlocking).toBe(false);
  await expectRestoredCountdown(page);
});

test.describe('touch landscape', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });
  test('a tap away from the hint skips and starts at three', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(85_000));
    for (const id of ['camera', 'pause']) {
      await expect(page.locator(`#${id}-button img`).first()).toHaveAttribute('data-loaded', 'true');
    }
    await watchFirstDigit(page, true);
    await page.evaluate(() => {
      window.tappedLivePrelude = false;
      document.addEventListener('touchstart', event => {
        window.tappedLivePrelude = document.body.hasAttribute('data-race-prelude') &&
          event.target === document.querySelector('#skip-race-prelude');
      }, { capture: true, once: true });
    });
    await start(page);
    await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
    await page.touchscreen.tap(10, 10);
    await expect(film(page)).toBeHidden();
    // Use one in-frame snapshot, not independent visibility polls across a 3-second film.
    expect(await page.evaluate(() => ({ snapshot: window.firstPreludeHud, tap: window.tappedLivePrelude }))).toEqual({
      snapshot: { hud: Array(hud.length + 1).fill(false), clock: false, touchHint: 'Tap anywhere', detachedArtwork: [] }, tap: true,
    });
    await expectRestoredCountdown(page, true);
  });
});

test('Always skip persists after reload and leaves the normal countdown', async ({ gameplayPage: page }) => {
  test.setTimeout(ciTimeout(95_000));
  await page.locator('#settings-button').click();
  await page.locator('[data-settings-section="display"]').click();
  const pref = page.getByRole('checkbox', { name: 'Always skip the pre-race cinematic' });
  // Both preferences must use the shared settings row and toggle geometry.
  const toggleStyles = locator => locator.evaluate(input => {
    const style = getComputedStyle(input);
    const thumb = getComputedStyle(input, '::before');
    const row = getComputedStyle(input.closest('label'));
    return {
      width: style.width, height: style.height, radius: style.borderRadius,
      appearance: style.appearance, thumbWidth: thumb.width, thumbHeight: thumb.height,
      thumbRadius: thumb.borderRadius, rowDisplay: row.display,
      rowMinHeight: row.minHeight, rowGap: row.gap, rowPadding: row.padding,
    };
  });
  const haptics = page.locator('[data-vfx="haptics"]');
  expect(await toggleStyles(pref)).toEqual(await toggleStyles(haptics));
  await pref.check();
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('skyline-rush-skip-race-prelude-v1'))).toBe('1');
  await watchFirstDigit(page);
  await start(page);
  await expect(clock(page)).toBeVisible({ timeout: ciTimeout(25_000) });
  await expect(film(page)).toBeHidden();
  await expectRestoredCountdown(page);
});


test.describe('countdown sound on a freshly drawn grid', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { window.preludeGridCues = []; });
    await page.route(/^https?:\/\/[^/]+\/src\/race-audio-events\.ts(?:\?|$)/, async route => {
      const response = await route.fetch({ maxRetries: 1 }), source = await response.text();
      // Observe the cues delivered by the production event frame, not how it constructs their names.
      const anchor = 'return frame;';
      if (source.split(anchor).length !== 2) throw new Error('Missing or repeated countdown audio frame');
      const body = source.replace(anchor, `
        for (const cue of frame.sounds) {
          if (typeof cue === 'string' && cue.startsWith('grid-')) {
            window.preludeGridCues.push({ cue, film: document.body.hasAttribute('data-race-prelude') });
          }
        }
        return frame;
      `);
      await route.fulfill({ response, body });
    });
  });

  test('Space skips before the first audible tick and leaves exactly three ticks', async ({ gameplayPage: page }) => {
    test.setTimeout(ciTimeout(85_000));
    await watchFirstDigit(page);
    await start(page);
    await expect(film(page)).toBeVisible({ timeout: ciTimeout(25_000) });
    expect(await page.evaluate(() => window.preludeGridCues)).toEqual([]);
    await page.keyboard.press('Space');
    await expect(film(page)).toBeHidden();
    await expectRestoredCountdown(page);
    await expect(page.locator('#race-status')).toHaveText('RACING', { timeout: ciTimeout(12_000) });
    expect(await page.evaluate(() => window.preludeGridCues)).toEqual(['grid-3', 'grid-2', 'grid-1'].map(cue => ({ cue, film: false })));
  });
});
