import { expect, settled, test, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { readFileSync } from 'node:fs';

const atlas = readFileSync(new URL('../src/assets/track-pack-icons.webp', import.meta.url));

// Vite may inline small WebP assets or emit hashed filenames. Check the actual atlas bytes in either build.
async function usesTrackPackAtlas(page, backgroundImage) {
  const url = /^url\("([^"]+)"\)$/.exec(backgroundImage)?.[1];
  if (!url) return false;
  if (url.startsWith('data:')) return url === `data:image/webp;base64,${atlas.toString('base64')}`;
  const response = await page.request.get(url);
  try { return response.ok() && (await response.body()).equals(atlas); }
  finally { await response.dispose(); }
}

test.use({ startupSeen: false });

test('track chooser installs a versioned visual pack once, then reuses it after reload', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-sound', 'off');
    localStorage.setItem('skyline-rush-unlocked', JSON.stringify(['coast', 'neon']));
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true }));
  });
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const card = page.locator('#lobby-track-options [data-track="neon"]');
  const download = page.locator('#lobby-track-options [data-pack-for="neon"]');
  await card.click();
  await expect(card).toHaveAttribute('data-pack-state', 'missing', { timeout: ciTimeout(10000) });
  await expect(download).toBeVisible();
  await expect(page.locator('#track-choose-pack-version')).toContainText('v1.0.0');
  await expect(page.locator('#track-choose-confirm')).toHaveAttribute('data-confirm-state', 'missing');
  await expect(page.locator('#track-choose-confirm')).toHaveText(/Download & Select|下載並選擇/);
  const expectedMB = new Intl.NumberFormat('en-US', { style: 'unit', unit: 'megabyte', unitDisplay: 'short', minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(readFileSync(new URL('../public/track-teasers/neon.jpg', import.meta.url)).byteLength / 1000000);
  await expect(page.locator('#track-choose-pack-version')).toContainText(expectedMB);
  await expect(page.locator('#track-chooser [role="progressbar"]')).toHaveCount(0);
  // Footer starts the existing installation, then confirms the track on success.
  await page.locator('#track-choose-confirm').click();
  await expect(card).toHaveAttribute('data-pack-state', 'ready', { timeout: ciTimeout(15000) });
  await expect(page.locator('#track-chooser')).toBeHidden();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(download).toBeHidden();
  await expect(download).toHaveAttribute('data-pack-progress', '100');
  await page.screenshot({ path: testInfo.outputPath('track-download-mobile.png'), animations: 'disabled', scale: 'css' });
  const cachedImage = await card.locator('.track-preview img').getAttribute('src');
  await page.context().setOffline(true);
  let offlineCached = false;
  try {
    offlineCached = await page.evaluate(async url => {
      try { return (await fetch(url)).ok; } catch { return false; }
    }, cachedImage);
  } finally { await page.context().setOffline(false); }
  expect(offlineCached).toBe(true);

  await page.reload();
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  await expect(card).toHaveAttribute('data-pack-state', 'ready', { timeout: ciTimeout(15000) });
  await expect(download).toBeHidden();
  await page.locator('#track-choose-confirm').click();
  await page.locator('#start-button').click();
  await expect(page.locator('#world')).toBeVisible({ timeout: ciTimeout(20000) });
  await expect(page.locator('#world')).toHaveAttribute('data-race-load-ms', /^\d+\.\d$/);
});

test('track download indicator stays legible on a wide chooser', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true })));
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  await expect(page.locator('#track-choose-pack-version')).toBeVisible();
  const buttons = page.locator('#lobby-track-options .track-card-select');
  await expect(buttons.first()).toHaveAttribute('data-pack-state', /^(checking|missing|ready|update|unavailable)$/);
  await expect(page.locator('#track-choose-confirm')).toBeVisible();
  await expect(page.locator('#lobby-track-options [data-pack-for="neon"]')).toBeVisible({ timeout: ciTimeout(12000) });
  await page.screenshot({ path: testInfo.outputPath('track-download-desktop.png'), animations: 'disabled', scale: 'css' });
});

test('each track owns a separate image-only download action and download-all skips cached packs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true })));
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const select = page.locator('#lobby-track-options [data-track="neon"]');
  const action = page.locator('#lobby-track-options [data-pack-for="neon"]');
  await expect(action).toBeVisible({ timeout: ciTimeout(12000) });
  await action.click();
  await expect(select).not.toHaveAttribute('aria-pressed', 'true');
  await expect(action).toHaveAttribute('data-pack-state', 'ready', { timeout: ciTimeout(15000) });
  await expect(action).toBeHidden();
  await expect(action).toHaveAttribute('data-pack-progress', '100');
  const all = page.locator('#track-choose-download-all');
  await expect(all).toBeVisible();
  await all.click();
  await expect(page.locator('#track-choose-pack-summary')).toContainText('16/16', { timeout: ciTimeout(45000) });
  await expect(all).toBeHidden();
  await expect(page.locator('#lobby-track-options .track-pack-action')).toHaveCount(16);
});

test('update and retry states use the refresh glyph, not the download glyph', async ({ page }) => {
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const action = page.locator('#lobby-track-options [data-pack-for="neon"]');
  await expect(action).toBeVisible({ timeout: ciTimeout(12000) });
  // This card renders the WebP sprite, not the legacy SVG (except its
  // progress ring). Sample each state in one tick so an async repaint cannot
  // reset the fixture between setting a state and observing its artwork.
  const frames = await action.evaluate(node => {
    const original = node.dataset.packState;
    try {
      return ['missing', 'update', 'error'].map(state => {
        node.dataset.packState = state;
        const rendered = getComputedStyle(node, '::before');
        return { visible: rendered.display !== 'none', image: rendered.backgroundImage, pos: rendered.backgroundPosition };
      });
    } finally { node.dataset.packState = original; }
  });
  expect(frames.map(frame => [frame.visible, frame.pos])).toEqual([[true, '0% 0%'], [true, '0% 100%'], [true, '0% 100%']]);
  for (const frame of frames) expect(await usesTrackPackAtlas(page, frame.image)).toBe(true);
});

test('old downloaded map opens mandatory update dialog and cannot enter until updated', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true })));
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.evaluate(async () => {
    await caches.delete('skyline-rush:track-assets:v1');
    const base = new URL(document.baseURI);
    const key = new URL('.skyline-packs/coast/low/track', base);
    await (await caches.open('skyline-rush:track-pack-receipts:v1')).put(key.href, new Response(JSON.stringify({ version: '0.9.0', signature: 'old-release' })));
  });
  // The available Chromium install guide must not seize input after the old
  // first-visit grace period. The next click must open the mandatory update.
  await page.waitForTimeout(4000);
  await page.locator('#start-button').click();
  const gate = page.locator('#track-required-update');
  await expect(gate).toBeVisible({ timeout: ciTimeout(10000) });
  await expect(gate).toHaveAttribute('data-update-state', 'ready');
  await expect.poll(() => gate.locator('.track-update-warning').evaluate(image => image.naturalWidth)).toBe(96);
  await expect(page.locator('#intro')).toBeVisible();
  await page.locator('#track-update-cancel').click();
  await expect(gate).toBeHidden();
  await page.locator('#start-button').click();
  await expect(gate).toBeVisible();
  await page.context().setOffline(true);
  try {
    await page.locator('#track-update-now').click();
    await expect(gate).toHaveAttribute('data-update-state', 'error');
    await expect(gate.locator('[role="status"]')).toHaveText(/Update failed/);
    await expect(page.locator('#track-update-now')).toHaveAccessibleName('Retry download');
    await expect(page.locator('#intro')).toBeVisible();
  } finally {
    await page.context().setOffline(false);
  }
  await page.locator('#track-update-now').click();
  await expect(gate).toBeHidden({ timeout: ciTimeout(15000) });
  await expect(page.locator('#intro')).toBeHidden({ timeout: ciTimeout(20000) });
});

test('generated WebP atlas switches hover/update frames without resizing touch target', async ({ page }) => {
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const action = page.locator('#lobby-track-options [data-pack-for="neon"]');
  await expect(action).toBeVisible({ timeout: ciTimeout(12000) });
  const frame = () => action.evaluate(node => {
    const style = getComputedStyle(node, '::before');
    return { image: style.backgroundImage, position: style.backgroundPosition, size: getComputedStyle(node).width };
  });
  await expect.poll(async () => usesTrackPackAtlas(page, (await frame()).image)).toBe(true);
  await expect.poll(async () => (await frame()).position).toBe('0% 0%');
  const originalSize = (await frame()).size;
  await action.hover();
  await expect.poll(async () => (await frame()).position).toBe('100% 0%');
  // The generic `.track-select button:hover` surface (#2a3b4d) must not paint behind the image-only action.
  await expect.poll(() => action.evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await action.evaluate(node => { node.dataset.packState = 'update'; });
  await expect.poll(async () => (await frame()).position).toBe('100% 100%');
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await frame()).position).toBe('0% 100%');
  expect((await frame()).size).toBe(originalSize);
});

test('download controls preserve mobile sightlines and accessible touch area', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  await settled(page.locator('#track-chooser'));
  const download = page.locator('#lobby-track-options [data-pack-for="neon"]');
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1024, 768], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    // The dialog fades separately from the translating track list. Measure the download target after both settle.
    await settled(download);
    const measured = await page.evaluate(() => {
      const dialog = document.querySelector('#track-chooser').getBoundingClientRect();
      const action = document.querySelector('#lobby-track-options [data-pack-for="neon"]').getBoundingClientRect();
      const footer = document.querySelector('.track-chooser-footer').getBoundingClientRect();
      return { dialog: { top: dialog.top, bottom: dialog.bottom, height: dialog.height },
        action: { width: action.width, height: action.height }, footerBottom: footer.bottom };
    });
    expect(measured.dialog.height, `Atlas height at ${width}x${height}`).toBeCloseTo(height, 0);
    expect(measured.dialog.top, `Atlas top at ${width}x${height}`).toBeCloseTo(0, 0);
    expect(measured.dialog.bottom, `Atlas bottom at ${width}x${height}`).toBeCloseTo(height, 0);
    expect(measured.footerBottom, `footer clipped at ${width}x${height}`).toBeLessThanOrEqual(height + 1);
    const cta = page.locator('#track-choose-confirm');
    await expect(cta).toBeInViewport({ ratio: 1 });
    const geometry = await cta.evaluate(el => ({ height: el.getBoundingClientRect().height,
      width: el.clientWidth, scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    expect(geometry.height).toBeGreaterThanOrEqual(44);
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width);
    expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight);
    expect(measured.action.width, `touch area width at ${width}x${height}`).toBeGreaterThanOrEqual(44);
    expect(measured.action.height, `touch area height at ${width}x${height}`).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath(`track-download-compact-${width}x${height}.png`), animations: 'disabled', scale: 'css' });
  }
});

test('per-track icon stays bottom-right without covering distance on desktop and phones', async ({ page }) => {
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const action = page.locator('#lobby-track-options [data-pack-for="neon"]');
  await expect(action).toBeVisible({ timeout: ciTimeout(12000) });
  await settled(page.locator('#track-chooser'));
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    const geometry = await page.evaluate(() => {
      const card = document.querySelector('#lobby-track-options [data-track="neon"]');
      const button = card.parentElement.querySelector('.track-pack-action');
      const distance = card.querySelector(':scope > span:last-child');
      const c = card.getBoundingClientRect(), b = button.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(distance);
      const overlap = [...range.getClientRects()].some(d => Math.min(d.right, b.right) - Math.max(d.left, b.left) > .5 &&
        Math.min(d.bottom, b.bottom) - Math.max(d.top, b.top) > .5);
      return { right: c.right - b.right, bottom: c.bottom - b.bottom, width: b.width, height: b.height, overlap };
    });
    expect(geometry.right, `right gap at ${width}x${height}`).toBeGreaterThanOrEqual(0);
    // The slanted wide poster starts its usable lower corner at a 51px inset.
    expect(geometry.right, `right gap at ${width}x${height}`).toBeLessThanOrEqual(width === 1280 ? 51 : 10);
    expect(geometry.bottom, `bottom gap at ${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(geometry.bottom, `bottom gap at ${width}x${height}`).toBeLessThanOrEqual(10);
    expect(geometry.width).toBeGreaterThanOrEqual(44);
    expect(geometry.height).toBeGreaterThanOrEqual(44);
    expect(geometry.overlap, `distance/status overlaps icon at ${width}x${height}`).toBe(false);
  }
});

test('up-to-date pack hides the corner icon while a new release restores the update action', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true })));
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const card = page.locator('#lobby-track-options [data-track="neon"]');
  const action = page.locator('#lobby-track-options [data-pack-for="neon"]');
  await expect(action).toBeVisible({ timeout: ciTimeout(12000) });
  await action.click();
  await expect(card).toHaveAttribute('data-pack-state', 'ready', { timeout: ciTimeout(15000) });
  await expect(action).toBeHidden();
  await expect(page.locator('#track-choose-download-all')).toBeVisible();
  await page.evaluate(async () => {
    const base = new URL(document.baseURI);
    const receipts = await caches.open('skyline-rush:track-pack-receipts:v1');
    const key = new URL('.skyline-packs/neon/low/track', base);
    await receipts.put(key.href, new Response(JSON.stringify({ version: '0.9.0', signature: 'old-release' })));
  });
  await page.locator('#track-choose-close').click();
  await page.locator('#lobby-tracks-toggle').click();
  await expect(card).toHaveAttribute('data-pack-state', 'update', { timeout: ciTimeout(12000) });
  await expect(action).toBeVisible();
  await expect(action).toHaveAttribute('data-pack-progress', '0');
});

test('each track pack keeps WebP artwork and overlays only the outer progress ring while downloading', async ({ page }) => {
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const trackList = page.locator('#lobby-track-options');
  await expect(trackList.locator('[data-pack-for="neon"]')).toBeVisible({ timeout: ciTimeout(12000) });

  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    // The list translates independently of the chooser, and its entry offset changes at compact breakpoints.
    // Wait for the list after resizing so its moving DOMRects cannot round a true 44px target down.
    await settled(trackList);
    const icons = await trackList.locator('.track-pack-action:not([hidden])').evaluateAll(nodes =>
      nodes.flatMap(node => {
        const original = node.dataset.packState;
        const originalDisabled = node.disabled;
        const samples = ['missing', 'update', 'error', 'downloading'].map(state => {
          node.dataset.packState = state;
          node.disabled = originalDisabled || state === 'downloading';
          const art = getComputedStyle(node, '::before');
          const button = getComputedStyle(node);
          const legacySvg = getComputedStyle(node.querySelector('svg'));
          return {
            track: node.dataset.packFor,
            state,
            image: art.backgroundImage,
            artVisible: art.display !== 'none',
            artWidth: parseFloat(art.width),
            artHeight: parseFloat(art.height),
            svgDisplay: legacySvg.display,
            svgWidth: parseFloat(legacySvg.width),
            svgHeight: parseFloat(legacySvg.height),
            ringDiameter: (() => {
              const circle = node.querySelector('.track-pack-ring-fill');
              const stroke = parseFloat(getComputedStyle(circle).strokeWidth);
              return (2 * circle.r.baseVal.value + stroke) * parseFloat(legacySvg.width) / 40;
            })(),
            ringInnerDiameter: (() => {
              const circle = node.querySelector('.track-pack-ring-fill');
              const stroke = parseFloat(getComputedStyle(circle).strokeWidth);
              return (2 * circle.r.baseVal.value - stroke) * parseFloat(legacySvg.width) / 40;
            })(),
            visibleGlyphs: [...node.querySelector('svg').children]
              .filter(child => child.localName !== 'circle' && getComputedStyle(child).display !== 'none').length,
            opacity: button.opacity,
            overflow: button.overflow,
            ringPointerEvents: legacySvg.pointerEvents,
            borderWidth: parseFloat(button.borderTopWidth),
            padding: parseFloat(button.paddingTop),
            surface: button.backgroundColor,
            shadow: button.boxShadow,
            targetWidth: node.getBoundingClientRect().width,
            targetHeight: node.getBoundingClientRect().height,
          };
        });
        node.dataset.packState = original;
        node.disabled = originalDisabled;
        return samples;
      }));
    expect(icons.length, `at least one visible track icon at ${width}x${height}`).toBeGreaterThan(0);
    for (const image of new Set(icons.map(icon => icon.image))) {
      expect(await usesTrackPackAtlas(page, image), 'every state references the original WebP atlas').toBe(true);
    }
    for (const icon of icons) {
      expect(icon.artVisible, `${icon.state} original artwork visible`).toBe(true);
      expect(icon.artWidth).toBe(40);
      expect(icon.artHeight).toBe(40);
      if (icon.state === 'downloading') {
        expect(icon.svgDisplay, 'show the progress ring during download').not.toBe('none');
        expect(icon.visibleGlyphs, 'no duplicate SVG download glyph').toBe(0);
        expect(icon.ringInnerDiameter, 'ring must clear the original artwork').toBeGreaterThanOrEqual(40);
        expect(icon.ringDiameter, 'ring must fit inside the card corner').toBeLessThanOrEqual(48);
        expect(icon.svgWidth).toBe(56);
        expect(icon.svgHeight).toBe(56);
        expect(icon.opacity).toBe('1');
        expect(icon.overflow).toBe('visible');
        expect(icon.ringPointerEvents).toBe('none');
      } else {
        expect(icon.svgDisplay, `${icon.state} must not render another SVG ring`).toBe('none');
      }
      expect(icon.borderWidth).toBe(0);
      expect(icon.padding).toBe(0);
      expect(icon.surface).toBe('rgba(0, 0, 0, 0)');
      expect(icon.shadow).toBe('none');
      const target = `${width}x${height} ${icon.track} ${icon.state} hit target`;
      expect(icon.targetWidth, `${target} width`).toBeGreaterThanOrEqual(44);
      expect(icon.targetHeight, `${target} height`).toBeGreaterThanOrEqual(44);
    }
  }
});

test('native close of mandatory update releases its gate and allows a fresh retry', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low', comfortable: true })));
  await page.goto('/');
  await page.locator('#startup-enter').click();
  await waitForHome(page);
  await page.evaluate(async () => {
    const key = new URL('.skyline-packs/coast/low/track', document.baseURI);
    await (await caches.open('skyline-rush:track-pack-receipts:v1')).put(key.href, new Response(JSON.stringify({ version: '0.9.0', signature: 'old-release' })));
  });
  const start = page.locator('#start-button'), gate = page.locator('#track-required-update');
  await start.click();
  await expect(gate).toBeVisible({ timeout: ciTimeout(10000) });
  await expect(gate.locator('#track-update-cancel')).toBeInViewport({ ratio: .98 });
  await expect(gate.locator('#track-update-now')).toBeInViewport({ ratio: .98 });
  await gate.evaluate(dialog => dialog.close());
  await expect(gate).toBeHidden();
  await expect.poll(() => gate.evaluate(dialog => [dialog.onclose, dialog.oncancel, dialog.querySelector('#track-update-now').onclick, dialog.querySelector('#track-update-cancel').onclick].every(handler => handler === null))).toBe(true);
  await expect(page.locator('#intro')).toBeVisible();
  await start.click();
  await expect(gate).toBeVisible({ timeout: ciTimeout(10000) });
  await page.locator('#track-update-cancel').click();
  await expect(gate).toBeHidden();
});
