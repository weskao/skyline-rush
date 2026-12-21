import { writeFile } from 'node:fs/promises';
import { clickLobbyOption } from './helpers/home-lobby.js';
import { toggleAirflowPreview } from './helpers/settings-browser.js';
import { test, expect, waitForHome, waitForWorldFrame } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';

const selected = page => page.locator('[data-track][aria-pressed="true"]').getAttribute('data-track');
const trackOrder = async page => {
  await waitForHome(page);
  await waitForWorldFrame(page);
  return page.locator('[data-track]').evaluateAll(buttons => buttons.map(button => button.dataset.track));
};
const chip = page => page.locator('#track-swipe');
// The hint chip clears itself 6 s after it shows, and the Settings toggle that raises it can outlast that on CI
// (main 44925164077): record each hint in the tick that sets it, then assert on the record.
const watchHints = page => chip(page).evaluate(element => {
  window.__hints = [];
  new MutationObserver(() => {
    if (element.dataset.state !== 'hint') return;
    const dot = element.querySelector('.swipe-gesture i');
    window.__hints.push({
      note: element.querySelector('#track-swipe-note').textContent,
      animation: getComputedStyle(dot).animationName,
      dotVisible: dot.getBoundingClientRect().width > 0,
    });
  }).observe(element, { attributes: true, attributeFilter: ['data-state'] });
});
const hints = page => page.evaluate(() => window.__hints);

// Real touch input through CDP: start, a few moves, release; holdMs pauses before lifting (no flick).
async function touchSwipe(page, from, to, y, { steps = 8, stepMs = 16, holdMs = 0, end = 'touchEnd' } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const point = x => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(from + (to - from) * i / steps) });
    await page.waitForTimeout(stepMs);
  }
  if (holdMs) await page.waitForTimeout(holdMs);
  await cdp.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] });
  await cdp.detach();
}

// Trackpad wheel events on the preview. A trackpad stamps its events 16ms apart on its own clock however late they reach the
// page (page.mouse.wheel stamps on delivery, so a slow CI round trip looks like the user pausing), and native wheel deltas are
// scaled differently per runner (Linux CI turned a 40px nudge into a full swipe), so both delta and timeStamp are pinned here.
// deliverMs spaces the deliveries; stallAt delays one delivery by 300ms.
async function trackpadSwipe(page, deltaX, events, { deliverMs = 16, stallAt = -1, at } = {}) {
  const world = page.locator('#world');
  const start = await page.evaluate(() => performance.now());
  for (let i = 0; i < events; i++) {
    if (i === stallAt) await page.waitForTimeout(300);
    await world.evaluate((canvas, { deltaX, timeStamp, at }) => {
      const target = at ? document.elementFromPoint(at.x, at.y) : canvas;
      if (!target) throw new Error("Trackpad test point missed the page");
      const event = new WheelEvent('wheel', { deltaX, deltaMode: 0, bubbles: true, cancelable: true });
      Object.defineProperty(event, 'timeStamp', { value: timeStamp });
      target.dispatchEvent(event);
    }, { deltaX, timeStamp: start + i * 16, at });
    await page.waitForTimeout(deliverMs);
  }
}

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('first Airflow shows the animated swipe hint once, and swiping the preview pages through tracks', async ({ page }) => {
    // Five CDP gestures, two scene changes and a Home reload can fill the default CI budget.
    test.setTimeout(ciTimeout(60_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    const [first, second] = await trackOrder(page);
    // Capture the brief completion state even if a slow software-rendered frame
    // delays Playwright past the chip's 1.4s visibility window.
    await chip(page).evaluate(element => {
      window.__sawSwipeDone = false;
      new MutationObserver(() => {
        if (element.dataset.state === 'done') window.__sawSwipeDone = true;
      }).observe(element, { attributes: true, attributeFilter: ['data-state'] });
    });
    await watchHints(page);
    await toggleAirflowPreview(page);
    await expect.poll(() => hints(page)).toHaveLength(1);
    const [hint] = await hints(page);
    expect(hint.note).toContain('Swipe left or right to change track');
    expect(hint.dotVisible).toBe(true);
    expect(hint.animation).toBe('swipe-gesture');
    expect(await page.evaluate(() => document.elementFromPoint(195, 560)?.id)).toBe('world');

    await touchSwipe(page, 195, 165, 560, { stepMs: 30, holdMs: 150 });
    expect(await selected(page), 'a short slow drag snaps back').toBe(first);
    await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);

    await touchSwipe(page, 320, 90, 560);
    await expect.poll(() => selected(page)).toBe(second);
    await expect.poll(() => page.evaluate(() => window.__sawSwipeDone)).toBe(true);
    await expect(page.locator('#track-swipe-name')).not.toHaveText('');
    await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);

    await touchSwipe(page, 70, 300, 560);
    await expect.poll(() => selected(page)).toBe(first);
    await page.waitForTimeout(800);
    await touchSwipe(page, 70, 300, 560);
    await page.waitForTimeout(800);
    expect(await selected(page), 'the first track rubber-bands instead of wrapping').toBe(first);

    // A touch starting in the iOS edge-swipe zone is left to the browser.
    await touchSwipe(page, 8, 260, 560);
    await page.waitForTimeout(800);
    expect(await selected(page)).toBe(first);

    await page.reload();
    await watchHints(page);
    await toggleAirflowPreview(page); // airflow was saved on: off, then on again
    await toggleAirflowPreview(page);
    await expect(page.locator('#airflow-toggle')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => hints(page)).toHaveLength(1); // each new page load gets one hint
    expect(errors).toEqual([]);
  });

  test('reduced motion still swipes, without sliding the scene', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const [, second] = await trackOrder(page);
    await toggleAirflowPreview(page);
    await expect.poll(() => page.locator('.swipe-gesture i').evaluate(dot => getComputedStyle(dot).animationName)).toBe('none');
    await touchSwipe(page, 320, 90, 560);
    await expect.poll(() => selected(page)).toBe(second);
    expect(await page.locator('#world').evaluate(canvas => canvas.style.transform)).toBe('');
  });
});

test('desktop: dragging the preview with the mouse changes track from the regular home screen', async ({ page }) => {
  await page.goto('/');
  const [, second] = await trackOrder(page);
  expect(await page.evaluate(() => document.elementFromPoint(1150, 600)?.id)).toBe('world');
  expect(await page.locator('#world').evaluate(canvas => getComputedStyle(canvas).cursor)).toBe('grab');
  await page.mouse.move(1150, 600);
  await page.mouse.down();
  for (let x = 1130; x >= 950; x -= 30) { await page.mouse.move(x, 600); await page.waitForTimeout(16); }
  await expect(chip(page)).toHaveAttribute('data-state', 'drag');
  await page.mouse.up();
  await expect.poll(() => selected(page)).toBe(second);
  await expect(page.locator(`[data-track="${second}"]`)).toHaveAttribute('aria-pressed', 'true');
});

test('desktop: a mouse drag past 20% of a wide screen switches track before the button is released', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.goto('/');
  const [, second] = await trackOrder(page);
  await page.mouse.move(1900, 800);
  await page.mouse.down();
  for (let x = 1860; x >= 1360; x -= 50) { await page.mouse.move(x, 800); await page.waitForTimeout(16); } // 540px > 512px
  await expect.poll(() => selected(page)).toBe(second);
  await page.mouse.move(1300, 800); // the rest of the held drag must not start a second switch
  await page.mouse.up();
  await page.waitForTimeout(600);
  expect(await selected(page)).toBe(second);
});

test('desktop: a two-finger trackpad swipe changes one track per gesture, momentum included', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' })));
  await page.goto('/');
  const [first, second, third] = await trackOrder(page);
  await page.mouse.move(1150, 600);
  const snapshots = page.locator('#track-swipe-scenes canvas');
  const scroll = (deltaX, events, options) => trackpadSwipe(page, deltaX, events, options);
  await scroll(10, 4);
  await page.waitForTimeout(400);
  expect(await selected(page), 'a nudge springs back').toBe(first);
  await expect(snapshots).toHaveCount(0);
  await scroll(30, 20, { stallAt: 12 }); // swipe plus its momentum tail, one event delivered late: still one track
  await expect.poll(() => selected(page)).toBe(second);
  await page.waitForTimeout(400);
  expect(await selected(page)).toBe(second);
  await expect(snapshots).toHaveCount(0);
  await scroll(30, 6);
  await expect.poll(() => selected(page)).toBe(third);
  await expect(snapshots).toHaveCount(0);
  await page.waitForTimeout(400);
  await scroll(-30, 6);
  await expect.poll(() => selected(page)).toBe(second);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 200); // vertical scrolling is not a swipe
  await page.waitForTimeout(400);
  expect(await selected(page)).toBe(second);
});

test('desktop: the lobby pages the 3D scene, while the track chooser owns its wheel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const [first, second] = await trackOrder(page);
  const point = async (selector, surface = '#intro') => {
    const locator = page.locator(selector).first();
    await expect(locator).toBeVisible();
    await locator.scrollIntoViewIfNeeded();
    await expect(locator).toBeInViewport();
    const { x, y, width, height } = await locator.boundingBox();
    const at = { x: x + width / 2, y: y + height / 2 };
    expect(await page.evaluate(({ x, y, surface }) => Boolean(document.elementFromPoint(x, y)?.closest(surface)), { ...at, surface })).toBe(true);
    return at;
  };
  await trackpadSwipe(page, 180, 1, { at: await point('.lobby-race-heading') });
  await expect.poll(() => selected(page)).toBe(second);
  await page.waitForTimeout(180);
  await trackpadSwipe(page, -180, 1, { at: await point('.lobby-race-heading') });
  await expect.poll(() => selected(page)).toBe(first);
  await page.waitForTimeout(180);
  await page.locator('#lobby-tracks-toggle').click();
  await trackpadSwipe(page, 180, 1, { at: await point('[data-track="coast"]', '#track-chooser') });
  await expect(page.locator('[data-track="coast"]')).toHaveAttribute('aria-pressed', 'true');
});

test('desktop: wheel momentum pauses over 160ms remain part of the same trackpad gesture', async ({ page }) => {
  await page.goto('/');
  const [, second] = await trackOrder(page);
  await page.mouse.move(1150, 600);
  // Under CPU-only WebGL, adjacent momentum events may reach the page >160ms apart.
  // Delivered 210ms apart but stamped 16ms apart, they are still the same physical swipe, not new gestures.
  await trackpadSwipe(page, 30, 9, { deliverMs: 210 });
  await expect.poll(() => selected(page)).toBe(second);
  await page.waitForTimeout(400);
  expect(await selected(page)).toBe(second);
});


test('desktop: neighboring 3D previews touch edge-to-edge while dragging, with no exposed background', async ({ page }, info) => {
  await page.goto('/');
  const [first, second] = await trackOrder(page);
  await page.evaluate(target => {
    const world = document.querySelector('#world');
    window.__edgePixels = canvas => {
      const probe = document.createElement('canvas');
      probe.width = probe.height = 16;
      const context = probe.getContext('2d');
      context.drawImage(canvas, 0, 0, canvas.width / 10, canvas.height, 0, 0, 16, 16);
      return Array.from(context.getImageData(0, 0, 16, 16).data);
    };
    world.addEventListener('skyline:showcase-frame', event => {
      if (event.detail === target) window.__targetEdge = window.__edgePixels(world);
    });
  }, second);
  await page.mouse.move(1150, 600);
  await page.mouse.down();
  await page.mouse.move(1020, 600, { steps: 6 });
  const pages = page.locator('#track-swipe-scenes canvas');
  await expect(pages).toHaveCount(2);
  const edges = await pages.evaluateAll(canvases => canvases.map(window.__edgePixels));
  const geometry = await pages.evaluateAll(canvases => canvases.map(canvas => {
    const box = canvas.getBoundingClientRect();
    const pixels = canvas.getContext('2d').getImageData(
      Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
    return { left: box.left, right: box.right, width: box.width, height: box.height, alpha: pixels[3] };
  }));
  expect(Math.abs(geometry[0].right - geometry[1].left)).toBeLessThan(1);
  expect(Math.abs(geometry[0].right - (1440 - 130)), 'the scenes move the full 130px drag, not a damped half').toBeLessThan(1);
  expect(geometry[0].left).toBeLessThanOrEqual(0);
  expect(geometry[1].right).toBeGreaterThanOrEqual(1440);
  expect(geometry.every(part => part.width === 1440 && part.height > 0 && part.alpha === 255), 'both actual scenes remain fully opaque').toBe(true);
  expect(await selected(page)).toBe(first);
  // The live WebGL renderer stays transparent to interactions but behind opaque snapshots.
  expect(await page.locator('#world').evaluate(canvas => canvas.style.opacity)).toBe('0');
  await page.mouse.up();
  await expect.poll(() => selected(page)).toBe(second);
  await expect(pages).toHaveCount(0);
  expect(await page.locator('#world').evaluate(canvas => canvas.style.opacity)).toBe('');
  const reference = await page.evaluate(() => window.__targetEdge);
  const distance = (a, b) => a.reduce((sum, sample, i) => sum + Math.abs(sample - b[i]), 0) / a.length;
  expect(reference, 'the official target has actual composed pixels').toBeDefined();
  expect(distance(reference, edges[1]), 'the exposed strip matches the target better than the outgoing scene')
    .toBeLessThan(distance(reference, edges[0]) / 2);
  await page.screenshot({ path: info.outputPath('warm-target-reference.png') });
});


for (const deliverMs of [16, 210]) {
test(`desktop trackpad scroll (${deliverMs}ms delivery): completed animation never re-exposes the departing track`, async ({ page }, info) => {
  await page.goto('/');
  const [, second] = await trackOrder(page);
  // Cover native ms tokens as well as the production bundle's minified seconds.
  if (deliverMs === 210) await page.evaluate(() => document.documentElement.style.setProperty('--dur-base', '240ms'));
  // commitSwipe selects the track first (software WebGL can delay animation frames), then slides the snapshots.
  // So the departing track must stay off-screen from the slide's end until the snapshot layer is removed:
  // sample every frame from the animation's `finished` (our reaction runs before commitSwipe's own await).
  await page.evaluate(targetTrack => {
    window.__swipeFrames = [];
    window.__swipeDurations = [];
    window.__selectedAtSlide = null;
    const selectedId = () => document.querySelector('[data-track][aria-pressed="true"]')?.dataset.track;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      if (this.id !== 'track-swipe-scenes') return animation;
      window.__swipeDurations.push(animation.effect.getTiming().duration);
      window.__selectedAtSlide = selectedId() === targetTrack; // the last animation is the commit slide; late wheel delivery may snap back first
      animation.finished.then(() => {
        if (selectedId() !== targetTrack) return; // a snap-back is not the commit
        const sample = () => {
          const canvases = document.querySelectorAll('#track-swipe-scenes canvas');
          if (canvases.length !== 2 || window.__swipeFrames.length >= 120) return;
          const outgoing = canvases[0].getBoundingClientRect();
          const incoming = canvases[1].getBoundingClientRect();
          window.__swipeFrames.push({ outgoingRight: outgoing.right, incomingLeft: incoming.left, incomingRight: incoming.right });
          requestAnimationFrame(sample);
        };
        sample();
      }, () => {});
      return animation;
    };
  }, second);
  await trackpadSwipe(page, 30, 8, { deliverMs }); // delayed delivery must keep the snapshot handoff intact
  expect(await page.evaluate(() => window.__swipeDurations), 'production slide keeps its 240ms motion token').toContain(240);
  await expect.poll(() => selected(page)).toBe(second);
  await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);
  expect(await page.evaluate(() => window.__selectedAtSlide), 'the choice is committed before the slide starts').toBe(true);
  const frames = await page.evaluate(() => window.__swipeFrames);
  expect(frames.length, 'frames sampled between the slide ending and the layer being removed').toBeGreaterThan(0);
  for (const seen of frames) {
    expect(seen.outgoingRight, 'old track must not reappear after snap animation finishes').toBeLessThanOrEqual(1);
    expect(seen.incomingLeft).toBeLessThanOrEqual(1);
    expect(seen.incomingRight).toBeGreaterThanOrEqual(1439);
  }
  await page.screenshot({ path: info.outputPath('trackpad-handoff.png') });
});
}

test('desktop: reduced motion cancels a snap-back without blocking the next swipe', async ({ page }) => {
  await page.goto('/');
  const [, second] = await trackOrder(page);
  await page.evaluate(() => document.documentElement.style.setProperty('--dur-fast', '4000ms'));
  await trackpadSwipe(page, 10, 4);
  const layer = page.locator('#track-swipe-scenes');
  await expect.poll(() => layer.evaluate(element => element.getAnimations().length)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(layer).toHaveJSProperty('childElementCount', 0);
  await page.mouse.move(1150, 600);
  await page.mouse.down();
  await page.mouse.move(950, 600, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => selected(page)).toBe(second);
});

test.describe('phone reload hint', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('swipe hint appears once per page load, even after a previous visit saved a hint marker', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-swipe-hint', 'shown'));
  await page.goto('/');
  await watchHints(page);
  await toggleAirflowPreview(page);
  await expect.poll(() => hints(page)).toHaveLength(1);
  await toggleAirflowPreview(page);
  await toggleAirflowPreview(page);
  expect(await hints(page), 'toggle off/on again in same loaded page must not repeat hint').toHaveLength(1); // settled: the observer already holds every hint set so far

  await page.reload();
  await watchHints(page);
  // Airflow setting persists; switch off then back on to trigger this page's first enable.
  await toggleAirflowPreview(page);
  await toggleAirflowPreview(page);
  await expect.poll(() => hints(page)).toHaveLength(1);
  });
});

test('desktop: a short drag snaps the joined previews back without changing track', async ({ page }) => {
  await page.goto('/');
  const [first] = await trackOrder(page);
  await page.mouse.move(1150, 600);
  await page.mouse.down();
  await page.mouse.move(1120, 600, { steps: 4 });
  await expect(page.locator('#track-swipe-scenes canvas')).toHaveCount(2);
  await page.waitForTimeout(160); // a held slow drag, not a 30px flick
  await page.mouse.up();
  await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);
  expect(await selected(page)).toBe(first);
});

test('desktop: existing preview wheel scroll enters and leaves live Coming Soon scenes', async ({ page }) => {
  await page.goto('/');
  await clickLobbyOption(page, '[data-track="cosmic"]');
  await trackpadSwipe(page, 30, 6);
  await expect(page.locator('[data-upcoming-track="dune-tempest"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#start-button')).toBeDisabled();
  await expect(page.locator('#world')).toBeVisible();
  await expect(page.locator('#upcoming-scene')).toBeHidden();
  await page.waitForTimeout(450);
  await trackpadSwipe(page, 30, 6);
  await expect(page.locator('[data-upcoming-track="monsoon-ruins"]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(450);
  await trackpadSwipe(page, -30, 6);
  await expect(page.locator('[data-upcoming-track="dune-tempest"]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(450);
  await trackpadSwipe(page, -30, 6);
  await expect(page.locator('[data-track="cosmic"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-upcoming-track][aria-pressed="true"]')).toHaveCount(0);
});

test.describe('phone upcoming preview swipe', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('uses existing canvas drag to switch between future and playable scenes', async ({ page }) => {
    await page.goto('/');
    await clickLobbyOption(page, '[data-upcoming-track="dune-tempest"]');
    // The visible intro is a scrollable overlay; touch gestures there belong to the
    // form, not the WebGL canvas. Airflow exposes the same preview swipe surface.
    await toggleAirflowPreview(page);
    await expect.poll(() => page.evaluate(() => document.elementFromPoint(320, 560)?.id)).toBe('world');
    await touchSwipe(page, 320, 90, 560);
    await expect(page.locator('[data-upcoming-track="monsoon-ruins"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#start-button')).toBeDisabled();
    // The choice is committed before the slide; a swipe started while it still runs is ignored (swipeBusy).
    await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);
    await touchSwipe(page, 70, 300, 560);
    await expect(page.locator('[data-upcoming-track="dune-tempest"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);
    await touchSwipe(page, 70, 300, 560);
    await expect(page.locator('[data-track="cosmic"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#upcoming-scene')).toBeHidden();
  });
});

test('a committed Coming Soon swipe selects the card exactly once', async ({ page }) => {
  await page.goto('/');
  await clickLobbyOption(page, '[data-track="cosmic"]');
  await page.evaluate(() => {
    const home = document.querySelector('#intro');
    window.__duneSelections = 0;
    new MutationObserver(records => {
      window.__duneSelections += records.filter(record =>
        record.oldValue !== 'dune-tempest' && home.dataset.lobbyTrack === 'dune-tempest').length;
    }).observe(home, { attributes: true, attributeOldValue: true, attributeFilter: ['data-lobby-track'] });
  });
  await trackpadSwipe(page, 30, 6);
  await expect(page.locator('[data-upcoming-track="dune-tempest"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#track-swipe-scenes')).toHaveJSProperty('childElementCount', 0);
  expect(await page.evaluate(() => window.__duneSelections)).toBe(1);
});

for (const quality of ['medium', 'high']) {
  test(`desktop: cold ${quality} swipe holds the Neon page until its formal WebGL frame`, async ({ page }, info) => {
    await page.addInitScript(tier => {
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: tier, enabled: true }));
      localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'neon']));
    }, quality);
    let release;
    let requested = false;
    const hold = new Promise(resolve => { release = resolve; });
    await page.route(`**/materials/neon-asphalt/asphalt_basecolor_${quality === 'medium' ? 1 : 2}k.ktx2`, async route => {
      requested = true;
      await hold;
      await route.continue();
    });
    await page.goto('/');
    const [first, second] = await trackOrder(page);
    expect([first, second]).toEqual(['coast', 'neon']);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.evaluate(() => {
      const canvas = document.querySelector('#world');
      const layer = document.querySelector('#track-swipe-scenes');
      const still = document.querySelector('#race-frame-still');
      window.__coldSwipe = { frames: [], firstPaint: [], slideEnd: null, dragStart: null, released: null, selected: null, assetReleased: null };
      const record = window.__coldSwipe;
      canvas.addEventListener('pointerdown', () => { record.dragStart = performance.now(); }, { once: true });
      canvas.addEventListener('pointerup', () => { record.released = performance.now(); }, { once: true });
      const home = document.querySelector('#intro');
      new MutationObserver((_, observer) => {
        if (home.dataset.lobbyTrack !== 'neon') return;
        record.selected = performance.now();
        observer.disconnect();
      }).observe(home, { attributes: true, attributeFilter: ['data-lobby-track'] });
      canvas.addEventListener('skyline:showcase-frame', event => {
        record.firstPaint.push({ track: event.detail, at: performance.now() });
      });
      const animate = layer.animate.bind(layer);
      layer.animate = (...args) => {
        const animation = animate(...args);
        if ('transform' in args[0][0]) animation.finished.then(() => { record.slideEnd = performance.now(); }, () => {});
        return animation;
      };
      const sample = () => {
        record.frames.push({ at: performance.now(), still: getComputedStyle(still).visibility === 'visible',
          target: layer.lastElementChild?.dataset.swipeTrack, offset: layer.lastElementChild?.getBoundingClientRect().left,
          live: getComputedStyle(canvas).visibility === 'visible' && getComputedStyle(canvas).opacity === '1' });
        if (record.frames.length < 900) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const layer = page.locator('#track-swipe-scenes');
    let heldView;
    try {
      await page.mouse.move(1150, 600);
      await page.mouse.down();
      await page.mouse.move(1020, 600, { steps: 6 });
      await expect.poll(() => requested, { message: 'the target showcase requests its quality-tier road texture' }).toBe(true);
      await page.screenshot({ path: info.outputPath('01-drag-edge.png') });
      await page.mouse.up();
      await expect.poll(() => selected(page)).toBe('neon');
      await page.screenshot({ path: info.outputPath('02-release.png') });
      await expect.poll(() => page.evaluate(() => window.__coldSwipe.slideEnd)).not.toBeNull();
      const loading = page.locator('#track-loading');
      await expect(loading).toBeVisible();
      await expect(loading.locator('.track-loading-name')).toHaveText('Neon Downtown');
      await expect(loading).toHaveAttribute('aria-busy', 'true');
      await page.screenshot({ path: info.outputPath('03-slide-ended-held.png') });
      heldView = await layer.evaluate(scenes => {
        const art = scenes.querySelector('[data-swipe-track="neon"] img');
        const bounds = art?.getBoundingClientRect();
        return { teaser: art?.getAttribute('src'), ratio: bounds ? bounds.width / bounds.height : null,
          decoded: (art?.naturalWidth ?? 0) > 0,
          fullStill: getComputedStyle(document.querySelector('#race-frame-still')).visibility === 'visible' };
      });
      await page.evaluate(() => { window.__coldSwipe.assetReleased = performance.now(); });
    } finally { release(); }
    await expect.poll(() => page.evaluate(() => window.__coldSwipe.firstPaint.map(event => event.track))).toContain('neon');
    await expect(layer).toHaveJSProperty('childElementCount', 0);
    await expect(page.locator('#track-loading')).toBeHidden();
    await page.screenshot({ path: info.outputPath('04-formal-frame.png') });
    const evidence = await page.evaluate(() => window.__coldSwipe);
    await writeFile(info.outputPath('cold-swipe-timings.json'), JSON.stringify(evidence, null, 2));
    expect.soft(heldView.teaser).toMatch(/track-teasers\/neon\.jpg/);
    expect.soft(heldView.ratio).toBeCloseTo(568 / 205, 2);
    expect.soft(heldView.decoded).toBe(true);
    expect.soft(heldView.fullStill).toBe(false);
    const firstPaint = evidence.firstPaint.find(event => event.track === 'neon').at;
    const revealed = evidence.frames.find(frame => frame.offset < 1440);
    expect(revealed, 'the target reaches the viewport during the drag').toBeDefined();
    const untilFirstPaint = evidence.frames.filter(frame => frame.at >= revealed.at && frame.at < firstPaint);
    expect(untilFirstPaint.length).toBeGreaterThan(0);
    expect(untilFirstPaint.every(frame => frame.target === 'neon' && !frame.still && !frame.live)).toBe(true);
    expect(evidence.firstPaint.map(event => event.track)).toEqual(['neon']);
    expect(errors).toEqual([]);
  });
}

test.describe('landscape touch track swipe', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test('cancels without selection and reverses after a completed swipe', async ({ page }, info) => {
    await page.goto('/');
    const [first, second] = await trackOrder(page);
    await toggleAirflowPreview(page);
    const layer = page.locator('#track-swipe-scenes');
    const start = await page.evaluate(() => {
      for (let y = 130; y < 315; y += 12) {
        for (let x = 660; x < 795; x += 12) if (document.elementFromPoint(x, y)?.id === 'world') return { x, y };
      }
      return null;
    });
    expect(start).not.toBeNull();
    await touchSwipe(page, start.x, start.x - 160, start.y, { end: 'touchCancel' });
    await expect(layer).toHaveJSProperty('childElementCount', 0);
    expect(await selected(page)).toBe(first);
    await touchSwipe(page, start.x, start.x - 160, start.y);
    await expect.poll(() => selected(page)).toBe(second);
    await expect(layer).toHaveJSProperty('childElementCount', 0);
    await page.screenshot({ path: info.outputPath('landscape-target.png') });
    await touchSwipe(page, start.x, start.x + 120, start.y);
    await expect.poll(() => selected(page)).toBe(first);
    await expect(layer).toHaveJSProperty('childElementCount', 0);
  });
});
