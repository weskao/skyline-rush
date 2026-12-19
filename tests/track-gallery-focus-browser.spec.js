import { ciTimeout } from './helpers/ci.js';
import { expect, gotoHome, settled, test } from './helpers/test.js';

async function openGallery(page) {
  await gotoHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  const shelf = chooser.locator('.track-select');
  return { chooser, shelf, cards: shelf.locator('.track-card-select') };
}

for (const [width, height, touch] of [[1440, 900, false], [390, 844, true], [844, 390, true]]) {
  test.describe(`applied track on opening at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' });

    test('paints the applied poster in its final composition without a selection animation', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('skyline-rush-unlocked', '["coast","neon"]');
        localStorage.setItem('skyline-rush-last-track', 'neon');
        localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false }));
      });
      await gotoHome(page);
      await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'neon');
      const opener = page.locator('#lobby-tracks-toggle');
      const chooser = page.locator('#track-chooser');
      const selected = chooser.locator('.track-card-select[data-track="neon"]');
      const expected = touch ? 'compact' : 'wide';
      const inspectOpening = async () => {
        await opener.evaluate(button => {
          button.addEventListener('click', () => {
            requestAnimationFrame(() => {
              const list = document.querySelector('#track-chooser .track-select');
              const card = list.querySelector('.track-card-select[aria-pressed="true"]');
              const shell = card.parentElement;
              window.trackOpeningFrame = {
                track: card.dataset.track,
                composition: shell.dataset.trackExpanded,
                width: shell.offsetWidth,
                neighborWidth: list.querySelector('[data-track="coast"]').parentElement.offsetWidth,
                scale: getComputedStyle(card.querySelector('.track-preview img')).scale,
                animating: shell.getAnimations({ subtree: true }).length > 0,
                gliding: list.hasAttribute('data-track-gliding'),
                rimPulse: card.hasAttribute('data-track-rim'),
              };
            });
          }, { once: true });
        });
        if (touch) await opener.tap();
        else await opener.click();
        await expect(chooser).toBeVisible();
        const first = await page.waitForFunction(() => window.trackOpeningFrame);
        const frame = await first.jsonValue();
        expect(frame).toMatchObject({ track: 'neon', composition: expected, scale: 'none', animating: false, gliding: false, rimPulse: false });
        if (touch) expect(frame.width).toBe(frame.neighborWidth);
        else expect(frame.width - frame.neighborWidth).toBeGreaterThan(100);
        await settled(chooser);
        expect(await selected.evaluate(card => card.parentElement.offsetWidth)).toBe(frame.width);
      };
      await inspectOpening();
      if (!touch) {
        await chooser.locator('#track-choose-close').click();
        await expect(chooser).toBeHidden();
        await expect(opener).toHaveAttribute('aria-expanded', 'false');
        await page.evaluate(() => { delete window.trackOpeningFrame; });
        await inspectOpening();
      }
    });

    // Middle of the list centers; the first poster can't, so it rests against the start.
    for (const track of ['tokyo', 'coast']) test(`opens with ${track} already centered and focused, without a scroll animation`, async ({ page }) => {
      await page.addInitScript(track => {
        localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'neon', 'tokyo']));
        localStorage.setItem('skyline-rush-last-track', track);
      }, track);
      await gotoHome(page);
      await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', track);
      const opener = page.locator('#lobby-tracks-toggle');
      const chooser = page.locator('#track-chooser');
      const shelf = chooser.locator('.track-select');
      const selected = chooser.locator(`.track-card-select[data-track="${track}"]`);
      // Sample the shelf on every frame of the entrance: it must not travel.
      await opener.evaluate(button => {
        button.addEventListener('click', () => {
          const list = document.querySelector('#track-chooser .track-select');
          const samples = window.trackOpeningScroll = [];
          window.trackOpeningSamplingDone = false;
          const start = performance.now();
          const sample = () => {
            samples.push({ left: list.scrollLeft, top: list.scrollTop, gliding: list.hasAttribute('data-track-gliding'),
              translate: getComputedStyle(list).translate,
              focused: document.activeElement?.dataset?.track ?? null });
            // Keep the whole entrance window and capture at least four actual frames on slow runners.
            if (samples.length < 4 || performance.now() - start < 700) requestAnimationFrame(sample);
            else window.trackOpeningSamplingDone = true;
          };
          requestAnimationFrame(sample);
        }, { once: true });
      });
      if (touch) await opener.tap();
      else await opener.click();
      await settled(chooser);
      await page.waitForFunction(() => window.trackOpeningSamplingDone);
      const samples = await page.evaluate(() => window.trackOpeningScroll);
      expect(samples.length).toBeGreaterThan(3);
      const [first] = samples;
      for (const frame of samples) {
        expect(frame).toMatchObject({ left: first.left, top: first.top, gliding: false, focused: track });
        expect(['none', '0px']).toContain(frame.translate);
      }
      await expect(selected).toBeFocused();
      expect(await aligned(selected, (await page.evaluate(() => matchMedia(
        '(min-width: 1200px) and (min-height: 701px), (pointer: coarse) and (min-width: 320px) and (min-height: 350px) and ((orientation: landscape) or (width > 760px))',
      ).matches)) ? 'x' : 'y')).toBe(true);
      if (track === 'coast') expect(await shelf.evaluate(el => el.scrollLeft + el.scrollTop)).toBe(0);
    });
  });
}

const aligned = (card, axis) => card.evaluate((node, axis) => {
  const shelf = node.closest('.track-select');
  const [viewport, box] = [shelf.getBoundingClientRect(), node.getBoundingClientRect()];
  const horizontal = axis === 'x';
  const size = horizontal ? shelf.clientWidth : shelf.clientHeight;
  const prior = horizontal ? shelf.scrollLeft : shelf.scrollTop;
  const max = horizontal ? shelf.scrollWidth - size : shelf.scrollHeight - size;
  const center = horizontal ? box.left + box.width / 2 - viewport.left : box.top + box.height / 2 - viewport.top;
  const wanted = Math.max(0, Math.min(max, prior + center - size / 2));
  return Math.abs(prior - wanted) <= 1.5;
}, axis);

const scrollPosition = shelf => shelf.evaluate(el => [el.scrollLeft, el.scrollTop, window.scrollX, window.scrollY]);
// Compositor rounding at the end of the dialog entrance is not a layout shift.
const expectStableBox = (before, after) => {
  for (const axis of ['width', 'height', 'x', 'y']) expect(Math.abs(after[axis] - before[axis])).toBeLessThan(.5);
};

test.describe('fine-pointer horizontal desktop gallery', () => {
  test.use({ viewport: { width: 1260, height: 800 }, reducedMotion: 'no-preference' });

  test('a glide starts without a jump and yields immediately to manual input or reduced motion', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
    const { shelf, cards } = await openGallery(page);
    const card = cards.nth(2);
    const capture = await card.evaluate(node => {
      const list = node.closest('.track-select');
      const before = list.scrollLeft;
      node.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      const active = list.hasAttribute('data-track-gliding');
      const after = list.scrollLeft;
      const snap = getComputedStyle(list).scrollSnapType;
      list.dispatchEvent(new WheelEvent('wheel', { deltaX: 40, bubbles: true }));
      return { before, after, active, snap, released: !list.hasAttribute('data-track-gliding') };
    });
    expect(capture).toMatchObject({ before: 0, after: 0, active: true, snap: 'none', released: true });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // Choose a different poster to request centering after manually interrupting the old one.
    const next = cards.nth(3);
    await next.click();
    await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
    await expect.poll(() => aligned(next, 'x')).toBe(true);
  });

  test('visible directional focus keeps the shelf still and rapid retargeting follows only the latest poster', async ({ page }) => {
    test.setTimeout(ciTimeout(70_000));
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
    const { shelf, cards } = await openGallery(page);
    const selected = cards.nth(3);
    const next = cards.nth(4);
    await selected.click();
    await expect.poll(() => aligned(selected, 'x')).toBe(true);
    await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
    await expect(next).toBeInViewport({ ratio: 1 });
    const centeredAt = await scrollPosition(shelf);
    await page.keyboard.press('ArrowRight');
    await expect(next).toBeFocused();
    await expect.poll(() => scrollPosition(shelf), { timeout: ciTimeout(3800) }).toEqual(centeredAt);
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    await expect(shelf).toHaveCSS('scroll-snap-type', 'none');

    // Dispatch a burst before the next frame. No intermediate request may move the rail or stage a card.
    const burst = await shelf.evaluate(list => {
      const before = list.scrollLeft;
      for (const key of ['End', 'Home', 'End']) {
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      }
      return [before, list.scrollLeft];
    });
    expect(burst[1]).toBe(burst[0]);
    const last = cards.last();
    await expect(last).toBeFocused();
    await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
    await expect.poll(() => aligned(last, 'x')).toBe(true);
    await page.keyboard.press('ArrowRight');
    await expect(last).toBeFocused();
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
  });

  test('keyboard gliding does not repeatedly measure a stationary poster', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
    const { shelf, cards } = await openGallery(page);
    const destination = cards.nth(5);
    await cards.nth(4).evaluate(card => card.focus({ preventScroll: true }));
    await destination.evaluate(card => {
      const shell = card.parentElement;
      const measure = shell.getBoundingClientRect.bind(shell);
      let reads = 0;
      Object.defineProperty(shell, 'glideRectReads', { get: () => reads });
      shell.getBoundingClientRect = () => {
        reads++;
        return measure();
      };
    });
    const before = await shelf.evaluate(list => list.scrollLeft);
    await page.keyboard.press('ArrowRight');
    await expect(destination).toBeFocused();
    await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
    expect(await shelf.evaluate(list => list.scrollLeft)).toBeGreaterThan(before);
    expect(Number(await destination.evaluate(card => Object.getOwnPropertyDescriptor(card.parentElement, 'glideRectReads').get()))).toBeLessThanOrEqual(1);
  });

  for (const [label, slowerPreviousPoster] of [
    ['a cold poster can finish loading after the selection glide is already settled', false],
    ['a cold poster does not overshoot when the previously selected poster shrinks more slowly', true],
  ]) test(label, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    let requested = false;
    await page.route('**/feature-assets/track-posters/canyon@3x.webp', async route => {
      requested = true;
      await hold;
      await route.continue();
    });
    try {
      const { shelf, cards } = await openGallery(page);
      if (slowerPreviousPoster) {
        await page.addStyleTag({
          content: '#track-chooser .track-card-shell:has([data-track="coast"]) { transition-duration: 1000ms !important; }',
        });
      }
      const selected = cards.nth(2);
      await expect(selected).toHaveAttribute('data-track', 'canyon');
      await expect.poll(() => requested).toBe(true);
      const steps = await selected.evaluate(card => new Promise(resolve => {
        const rail = card.closest('.track-select');
        const offsets = [rail.scrollLeft];
        card.click();
        const sample = () => {
          offsets.push(rail.scrollLeft);
          if (rail.hasAttribute('data-track-gliding')) requestAnimationFrame(sample);
          else resolve(offsets);
        };
        requestAnimationFrame(sample);
      }));
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => aligned(selected, 'x')).toBe(true);
      expect(new Set(steps).size).toBeGreaterThan(3);
      expect(steps.every((offset, index) => index === 0 || offset >= steps[index - 1] - 1), `Scroll offsets: ${steps.join(", ")}`).toBe(true);
      await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
      expect(await selected.locator('.track-preview img').evaluate(image => image.complete)).toBe(false);
    } finally { release(); }
  });

  test('edge arrows fade in fixed slots and pass focus to a visible poster without staging', async ({ page }) => {
    test.setTimeout(ciTimeout(65_000));
    await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
    const { chooser, shelf, cards } = await openGallery(page);
    const prev = chooser.locator('#track-gallery-prev');
    const next = chooser.locator('#track-gallery-next');
    const slots = () => chooser.locator('.track-gallery-browse button').evaluateAll(els =>
      els.map(el => el.getBoundingClientRect().toJSON()));
    const initialSlots = await slots();
    await expect(prev).toHaveAttribute('aria-disabled', 'true');
    await expect(prev).toHaveAttribute('tabindex', '-1');
    await expect(prev).toHaveCSS('opacity', '0');
    await expect(prev).toHaveCSS('transition-duration', '0.18s, 0s');
    await expect(prev).toHaveCSS('pointer-events', 'none');

    const box = await shelf.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(420, 0);
    await expect(prev).toHaveAttribute('aria-disabled', 'false');
    await expect(prev).toHaveCSS('opacity', '1');
    expect(await slots()).toEqual(initialSlots);

    await shelf.evaluate(el => { el.scrollLeft = el.scrollWidth - el.clientWidth - 60; });
    await next.focus();
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next).toHaveAttribute('tabindex', '-1');
    await expect(next).toHaveCSS('opacity', '0');
    const focusedPoster = shelf.locator('.track-card-select:focus');
    await expect(focusedPoster).toHaveCount(1);
    await expect(focusedPoster).toBeInViewport({ ratio: 1 });
    await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
    expect(await slots()).toEqual(initialSlots);
  });

  test('staging centers real posters, keyboard focus clamps at edges, and Home only changes on Confirm', async ({ page }) => {
    test.setTimeout(ciTimeout(85_000));
    const { chooser, shelf, cards } = await openGallery(page);
    const middle = cards.nth(2);
    const first = cards.first();
    const last = cards.last();
    const footer = chooser.locator('.track-chooser-footer');
    const before = await footer.boundingBox();
    await expect(middle).toBeInViewport({ ratio: 1 });
    await middle.click();
    await expect(middle).toBeFocused();
    await expect(middle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => aligned(middle, 'x')).toBe(true);
    await expect(chooser.locator('#track-gallery-prev')).toHaveAttribute('aria-disabled', 'false');
    const nearby = cards.nth(3);
    await page.keyboard.press('ArrowRight');
    await expect(nearby).toBeFocused();
    await expect(nearby).toBeInViewport({ ratio: 1 });
    await expect(middle).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('End');
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect.poll(() => aligned(last, 'x')).toBe(true);
    await expect(middle).toHaveAttribute('aria-pressed', 'true');
    await expect(chooser.locator('#track-gallery-next')).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Enter');
    await expect(last).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Home');
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport({ ratio: 1 });
    await expect.poll(() => scrollPosition(shelf)).toEqual([0, 0, 0, 0]);
    await expect(chooser.locator('#track-gallery-prev')).toHaveAttribute('aria-disabled', 'true');
    expectStableBox(before, await footer.boundingBox());
    const brief = footer.locator('#track-choose-brief');
    await expect(brief).toContainText('Rift Spine');
    expect(await brief.evaluate(el => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].every(line => line.left >= box.left - 1 &&
        line.right <= box.right + 1 && line.top >= box.top - 1 && line.bottom <= box.bottom + 1);
    })).toBe(true);
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');

    await chooser.getByRole('button', { name: 'Desert', exact: true }).click();
    await expect(chooser.locator('.track-card-select:visible')).toHaveCount(2);
    await expect(last).toBeHidden();
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    const dune = chooser.locator('[data-upcoming-track="dune-tempest"]');
    await dune.click();
    await expect(dune).toBeFocused();
    await expect(dune).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollPosition(shelf)).toEqual([0, 0, 0, 0]);
    await expect(chooser.locator('#track-gallery-next')).toHaveAttribute('aria-disabled', 'true');
  });
});

test.describe('fine-pointer desktop grid', () => {
  test.use({ viewport: { width: 900, height: 535 }, reducedMotion: 'reduce' });

  test('moves only the vertical card grid when a visible row is selected', async ({ page }) => {
    test.setTimeout(ciTimeout(55_000));
    const { shelf, cards } = await openGallery(page);
    const index = await shelf.evaluate(el => {
      const frame = el.getBoundingClientRect();
      const max = el.scrollHeight - el.clientHeight;
      return [...el.querySelectorAll('.track-card-select')].findIndex(card => {
        const rect = card.getBoundingClientRect();
        const target = rect.top + rect.height / 2 - frame.top - el.clientHeight / 2;
        return rect.top >= frame.top && rect.bottom <= frame.bottom && target >= 12 && target <= max;
      });
    });
    expect(index).toBeGreaterThanOrEqual(0);
    const card = cards.nth(index);
    await card.click();
    await expect(card).toBeFocused();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => aligned(card, 'y')).toBe(true);
    await expect.poll(async () => {
      const [left, top, pageX, pageY] = await scrollPosition(shelf);
      return left === 0 && top > 0 && pageX === 0 && pageY === 0;
    }).toBe(true);
  });
});

test.describe('touch on a wide track gallery', () => {
  test.use({ viewport: { width: 1260, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('tapping a visible card stages it without moving the scroller', async ({ page }) => {
    test.setTimeout(ciTimeout(55_000));
    const { shelf, cards } = await openGallery(page);
    const card = cards.nth(2);
    await expect(card).toBeInViewport({ ratio: 1 });
    const before = await scrollPosition(shelf);
    await card.tap();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => scrollPosition(shelf)).toEqual(before);
  });
});

test('a desktop poster grows in the shelf and keeps its neighbors and action dock accessible', async ({ page }) => {
  test.setTimeout(ciTimeout(65_000));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
  const dialog = (await openGallery(page)).chooser;
  const shelf = dialog.locator('.track-select');
  const card = shelf.locator('.track-card-select').nth(2);
  const adjacent = shelf.locator('.track-card-select').nth(3);
  const dock = dialog.locator('.track-chooser-footer');
  const before = await card.boundingBox();
  const fixedDock = await dock.boundingBox();
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  const shell = dialog.locator('.track-card-shell[data-track-expanded="wide"]');
  await expect(shell).toHaveCSS('transition-duration', '0.32s');
  await expect.poll(async () => (await card.boundingBox()).width - before.width).toBeGreaterThan(100);
  await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
  const selected = await card.boundingBox(), neighbor = await adjacent.boundingBox();
  expect(selected.x + selected.width).toBeLessThan(neighbor.x);
  const viewport = await shelf.boundingBox();
  expect(Math.abs(selected.x + selected.width / 2 - viewport.x - viewport.width / 2)).toBeLessThan(2);
  expectStableBox(fixedDock, await dock.boundingBox());
  await expect(dialog.locator('.track-card-shell[data-track-expanded]')).toHaveCount(1);
  await adjacent.focus();
  await adjacent.press('Enter');
  await expect(adjacent).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => Math.abs((await card.boundingBox()).width - before.width)).toBeLessThan(1);
  await expect(dialog.locator('.track-card-shell[data-track-expanded] .track-card-select')).toHaveCount(1);
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');
  await dialog.locator('#track-choose-close').click();
  await expect(dialog).not.toHaveAttribute('open', '');
  await expect(dialog.locator('[data-track-expanded]')).toHaveCount(0);
});

test('category tabs restore the selected poster at its final width and focus position without replaying motion', async ({ page }) => {
  test.setTimeout(ciTimeout(65_000));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
  const { chooser, shelf } = await openGallery(page);
  const canyon = chooser.locator('.track-card-select[data-track="canyon"]');
  const all = chooser.locator('[data-track-filter="all"]');
  const city = chooser.locator('[data-track-filter="city"]');
  const desert = chooser.locator('[data-track-filter="desert"]');
  const shell = canyon.locator('..');
  await canyon.click();
  await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
  const chosenSize = (await shell.boundingBox()).width;
  const footer = chooser.locator('#track-choose-selection');
  const staged = await footer.textContent();
  await city.click();
  await expect(canyon).toBeHidden();
  await expect(footer).toHaveText(staged);
  await desert.press('Enter');
  await expect(desert).toBeFocused();
  await expect(canyon).toHaveAttribute('aria-pressed', 'true');
  await expect(shell).toHaveAttribute('data-track-expanded', 'wide');
  await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
  await expect(canyon).not.toHaveAttribute('data-track-rim', /./);
  expect((await shell.boundingBox()).width).toBeCloseTo(chosenSize, 0);
  expect(await aligned(canyon, 'x')).toBe(true);
  expect(await shell.evaluate(node => node.getAnimations().length)).toBe(0);
  await all.click();
  await expect(all).toBeFocused();
  await expect(canyon).toHaveAttribute('aria-pressed', 'true');
  expect(await aligned(canyon, 'x')).toBe(true);
  await expect(footer).toHaveText(staged);
  await expect(page.locator('#intro')).toHaveAttribute('data-lobby-track', 'coast');
});

test('the desktop focus follows a poster whose layout settles after its scroll easing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: false })));
  const { shelf, cards } = await openGallery(page);
  // Make a transition that outlives the initial easing deterministic.
  await page.addStyleTag({
    content: '#track-chooser[open] .track-card-shell { transition: inline-size 3200ms linear !important; }',
  });
  const card = cards.nth(2);
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(shelf).toHaveAttribute('data-track-gliding', '');
  await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
  expect(await card.evaluate(node => node.parentElement.getAnimations().some(a => a.playState === 'running'))).toBe(false);
  await expect.poll(() => aligned(card, 'x')).toBe(true);
});

test('reduced motion keeps the wide composition but skips the width transition and glide', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dialog = (await openGallery(page)).chooser;
  const card = dialog.locator('.track-card-select').nth(2);
  const before = await card.boundingBox();
  await card.click();
  const shell = dialog.locator('.track-card-shell[data-track-expanded]');
  await expect(shell).toHaveCSS('transition-duration', '0s');
  expect((await card.boundingBox()).width - before.width).toBeGreaterThan(100);
  await expect(dialog.locator('.track-select')).not.toHaveAttribute('data-track-gliding', '');
});

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }]) {
  test.describe(`touch panorama ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('selects touch artwork without reflowing cards or moving the page', async ({ page }) => {
      const dialog = (await openGallery(page)).chooser;
      const shelf = dialog.locator('.track-select');
      const card = dialog.locator('.track-card-select').nth(1);
      const picture = card.locator('.track-preview img');
      const panorama = viewport.width === 390;
      await expect(picture).toHaveCSS('scale', '1.095');
      const layout = () => card.evaluate(node => {
        const shell = node.parentElement;
        return [shell.offsetLeft, shell.offsetTop, shell.offsetWidth, shell.offsetHeight];
      });
      const before = await layout();
      const scrollBefore = await scrollPosition(shelf);
      await card.tap();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      await expect(picture).toHaveCSS('scale', 'none');
      expect(await layout()).toEqual(before);
      const scrollAfter = await scrollPosition(shelf);
      if (panorama) expect(scrollAfter).toEqual(scrollBefore);
      else expect(scrollAfter.slice(1)).toEqual(scrollBefore.slice(1));
      await expect(card).toBeInViewport({ ratio: .99 });
      await expect(dialog.locator('#track-choose-confirm')).toBeInViewport({ ratio: 1 });
    });
  });
}

for (const viewport of [{ width: 820, height: 1180 }, { width: 768, height: 1024 }]) {
  test.describe(`portrait tablet composition ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('uses wider angled posters without losing the next route cue or briefing actions', async ({ page }) => {
      const { chooser, shelf, cards } = await openGallery(page);
      await expect(chooser.locator('.track-gallery-filters button').first()).toBeInViewport({ ratio: 1 });
      const card = cards.nth(1);
      await card.tap();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      await expect(chooser.locator('#track-choose-confirm')).toBeInViewport({ ratio: 1 });
      const layout = await shelf.evaluate(node => {
        const root = node.closest('dialog');
        const box = el => el.getBoundingClientRect();
        const filters = box(root.querySelector('.track-gallery-filters'));
        const poster = box(node.querySelector('.track-card-select'));
        const next = box(node.querySelectorAll('.track-card-select')[2]);
        const dock = box(root.querySelector('.track-chooser-footer'));
        const image = box(root.querySelector('#track-choose-art'));
        return {
          topGap: poster.top - filters.bottom,
          bottomGap: dock.top - poster.bottom,
          posterHeight: poster.height,
          posterWidth: poster.width,
          nextPoster: box(node).right - next.left,
          slant: Number.parseFloat(getComputedStyle(node.querySelector(".track-card-select"), "::before").clipPath.match(/polygon\(([^ ]+)/)?.[1] ?? "0"),
          thumbnail: image.height,
          verticalScroll: node.scrollHeight - node.clientHeight,
        };
      });
      expect(layout.topGap).toBeLessThan(80);
      expect(layout.bottomGap).toBeLessThan(110);
      expect(layout.posterHeight).toBeGreaterThan(viewport.height * .54);
      expect(layout.posterWidth).toBeGreaterThanOrEqual(viewport.width * .32);
      expect(layout.posterHeight / layout.posterWidth).toBeLessThan(2.85);
      expect(layout.slant).toBeGreaterThanOrEqual(36);
      expect(layout.nextPoster).toBeGreaterThanOrEqual(44);
      expect(layout.nextPoster).toBeLessThan(layout.posterWidth);
      expect(layout.thumbnail).toBeGreaterThanOrEqual(60);
      expect(layout.verticalScroll).toBeLessThanOrEqual(1);
      for (const id of ['coast', 'neon']) {
        const density = await shelf.locator(`[data-track="${id}"] .track-preview img`).evaluate(async image => {
          await image.decode();
          const { width, height } = image.getBoundingClientRect();
          return Math.min(image.naturalWidth / width, image.naturalHeight / height);
        });
        expect(density, `${id} uses native 3× art even on the tall card`).toBeGreaterThanOrEqual(3);
      }
      await page.screenshot({ path: test.info().outputPath('portrait-tablet-atlas.png'), scale: 'css' });
    });
  });
}
