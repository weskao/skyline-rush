import { ciTimeout } from './helpers/ci.js';
import { expect, settled, test, waitForHome } from './helpers/test.js';
import { resizeTo } from './helpers/viewport.js';

const previewIds = ['dune-tempest', 'monsoon-ruins', 'skyfall-archipelago',
  'volcanic-crown', 'stormline-megacity', 'frostbite-canyon'];
const bannerPath = id => '/track-teasers/' + id + '.jpg';
const posterPath = id => '/feature-assets/track-posters/' + id + '-desktop.webp';
const rebuiltPosters = [
  ['coast', 'coast', 'coast@3x.webp', [1488, 1768]],
  ['neon', 'city', 'neon@3x.webp', [1441, 1812]],
  ['frostbite-canyon', 'mountain', 'frostbite-canyon-desktop.webp', [1475, 1785]],
  ['canyon', 'desert', 'canyon@3x.webp', [1481, 1812]],
  ['aurora', 'mountain', 'aurora@3x.webp', [1481, 1813]],
  ['spiral', 'special', 'spiral@3x.webp', [1488, 1809]],
  ['taipei', 'city', 'taipei@3x.webp', [1480, 1809]],
  ['tokyo', 'city', 'tokyo@3x.webp', [1491, 1807]],
  ['alpine', 'mountain', 'alpine@3x.webp', [1488, 1813]],
  ['coastal', 'coast', 'coastal@3x.webp', [1484, 1805]],
  ['cosmic', 'special', 'cosmic@3x.webp', [1482, 1776]],
  ['dune-tempest', 'desert', 'dune-tempest-desktop.webp', [1480, 1821]],
  ['monsoon-ruins', 'special', 'monsoon-ruins-desktop.webp', [1473, 1808]],
  ['skyfall-archipelago', 'special', 'skyfall-archipelago-desktop.webp', [1488, 1804]],
  ['volcanic-crown', 'special', 'volcanic-crown-desktop.webp', [1489, 1808]],
  ['stormline-megacity', 'city', 'stormline-megacity-desktop.webp', [1464, 1824]],
];
const revisionNativeSizes = new Map(rebuiltPosters.map(([id, , , size]) => [id, size]));
const previewCard = (chooser, id) => chooser.locator('button[data-upcoming-track="' + id + '"]');

async function openChooser(page) {
  await page.addInitScript(() => {
    localStorage.setItem('skyline-rush-locale', 'zh-TW');
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
  });
  await page.goto('/');
  await waitForHome(page);
  await page.locator('#lobby-tracks-toggle').click();
  const chooser = page.locator('#track-chooser');
  await settled(chooser);
  await expect(chooser.locator('button[data-upcoming-track]')).toHaveCount(previewIds.length);
  return chooser;
}

async function expectImage(card, id, desktop) {
  await card.scrollIntoViewIfNeeded(); // Trigger real lazy loading without replacing the source.
  const image = card.locator('.track-preview img');
  const candidate = desktop ? posterPath(id) : bannerPath(id);
  await expect(image).toHaveAttribute('src', new RegExp('/track-teasers/' + id + '\\.jpg$'));
  await expect.poll(async () => image.evaluate(async node => {
    try { await node.decode(); } catch { return null; /* Resizing can cancel the pending decode. */ }
    return [new URL(node.currentSrc).pathname, node.naturalWidth, node.naturalHeight];
  })).toEqual([expect.stringContaining(candidate), ...(desktop ? revisionNativeSizes.get(id) ?? [971, 1619] : [568, 205])]);
}

test.describe('upcoming track desktop posters', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('only the gallery uses tall artwork, with original images and preview actions intact', async ({ page }, info) => {
    test.setTimeout(ciTimeout(110_000));
    const chooser = await openChooser(page);
    const densityReport = [];
    for (const [width, height] of [[1440, 900], [1920, 1080]]) {
      if (width !== 1440) await resizeTo(page, width, height);
      for (const id of previewIds) {
        const card = previewCard(chooser, id);
        await expectImage(card, id, true);
        const image = card.locator('.track-preview img');
        const dimensions = await image.evaluate(node => {
          const { width, height } = node.getBoundingClientRect();
          return { width, height, naturalWidth: node.naturalWidth, naturalHeight: node.naturalHeight };
        });
        expect(dimensions.width).toBeGreaterThan(0);
        expect(dimensions.height).toBeGreaterThan(0);
        const density = Math.min(dimensions.naturalWidth / dimensions.width, dimensions.naturalHeight / dimensions.height);
        densityReport.push({ id, viewport: { width, height }, ...dimensions, density });
        expect(density, id + ' native pixel density at ' + width).toBeGreaterThanOrEqual(width === 1440 ? 3 : 2.8);
        if (process.env.MOTORSPORT_VISUAL && width === 1440) {
          await card.screenshot({ path: info.outputPath(id + '-desktop-poster.png'), scale: 'css' });
        }
      }
      const card = previewCard(chooser, previewIds.at(-1));
      await card.click();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      await expect(chooser.locator('#track-choose-art')).toHaveAttribute('src', /\/track-teasers\/frostbite-canyon\.jpg$/);
      const action = chooser.locator('#track-choose-confirm');
      await expect(action).toBeInViewport({ ratio: 1 });
      await expect(action).toHaveAttribute('data-preview-only', 'true');
      if (process.env.MOTORSPORT_VISUAL) await chooser.screenshot({ path: info.outputPath('upcoming-posters-' + width + '.png'), scale: 'css' });
    }
    await info.attach('upcoming-poster-density', { body: JSON.stringify(densityReport, null, 2), contentType: 'application/json' });
    await chooser.locator('#track-choose-confirm').click();
    await expect(chooser).toBeHidden();
    await expect(page.locator('#lobby-hero-art')).toHaveAttribute('src', /\/track-teasers\/frostbite-canyon\.jpg$/);
    await expect(page.locator('#start-button')).toBeDisabled();
  });

  for (let offset = 0; offset < rebuiltPosters.length; offset += 3) {
    const sources = rebuiltPosters.slice(offset, offset + 3);
    test('redrawn desktop posters ' + (offset / 3 + 1) + ' keep native 3× through selection and tab restoration', async ({ page }, info) => {
      test.setTimeout(ciTimeout(115_000));
      // First-frame restoration should not need the reduced-motion setting to skip a replay.
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const chooser = await openChooser(page);
      const shelf = chooser.locator('#lobby-track-options');
      for (const [width, height] of [[1440, 900], [1920, 1080]]) {
        if (width !== 1440) await resizeTo(page, width, height);
        for (const [id, family, filename, native] of sources) {
          const selector = previewIds.includes(id) ? '[data-upcoming-track="' + id + '"]' : '[data-track="' + id + '"]';
          const card = chooser.locator(selector);
          const shell = card.locator('..');
          const image = card.locator('.track-preview img');
          const awayFamily = family === 'desert' ? 'city' : 'desert';
          const awayTrack = family === 'desert' ? 'neon' : 'canyon';
          // Switch away from the target so the narrow capture is never a retained selection.
          await chooser.locator('[data-track-filter="all"]').click();
          await chooser.locator('[data-track="' + awayTrack + '"]').click();
          await chooser.locator('[data-track-filter="' + family + '"]').click();
          await expect(shell).not.toHaveAttribute('data-track-expanded', /./);
          await card.scrollIntoViewIfNeeded();
          await expect.poll(() => image.evaluate(async element => {
            await element.decode();
            return [new URL(element.currentSrc).pathname.split('/').pop(), element.naturalWidth, element.naturalHeight];
          })).toEqual([filename, ...native]);
          const pixels = element => {
            const { width: w, height: h } = element.getBoundingClientRect();
            return [w, h, Math.min(element.naturalWidth / w, element.naturalHeight / h)];
          };
          const narrow = await image.evaluate(pixels);
          expect(narrow[2], filename + ' resting density at ' + width).toBeGreaterThanOrEqual(3);
          const capture = state => process.env.MOTORSPORT_VISUAL
            ? card.screenshot({ path: info.outputPath(width + '-' + filename.replace(/\.webp$/, '') + '-' + state + '.png'), scale: 'css' })
            : Promise.resolve();
          await capture('resting');
          await card.click();
          await expect(card).toHaveAttribute('aria-pressed', 'true');
          await expect(shell).toHaveAttribute('data-track-expanded', 'wide');
          await expect(shelf).not.toHaveAttribute('data-track-gliding', '');
          await expect.poll(() => shell.evaluate(node => node.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
          const expanded = await image.evaluate(pixels);
          expect(expanded[0]).toBeGreaterThan(narrow[0] + 35);
          expect(expanded[2], filename + ' expanded density at ' + width).toBeGreaterThanOrEqual(3);
          await capture('expanded');

          await chooser.locator('[data-track-filter="' + awayFamily + '"]').click();
          await expect(card).toBeHidden();
          const restored = await chooser.locator('[data-track-filter="' + family + '"]').evaluate((tab, cardSelector) => {
            tab.click();
            return new Promise(resolve => requestAnimationFrame(() => {
              const button = document.querySelector(cardSelector);
              const picture = button.querySelector('.track-preview img');
              const { width: w, height: h } = picture.getBoundingClientRect();
              resolve([w, h, Math.min(picture.naturalWidth / w, picture.naturalHeight / h),
                button.getAttribute('aria-pressed'), button.parentElement.dataset.trackExpanded,
                button.parentElement.getAnimations().length, new URL(picture.currentSrc).pathname.split('/').pop()]);
            }));
          }, selector);
          expect(restored[0]).toBeCloseTo(expanded[0], 0);
          expect(restored[1]).toBeCloseTo(expanded[1], 0);
          expect(restored[2], filename + ' first restored frame at ' + width).toBeGreaterThanOrEqual(3);
          expect(restored.slice(3)).toEqual(['true', 'wide', 0, filename]);
          await capture('restored');
        }
      }
    });
  }

  test('a hinged viewport uses the panoramic file even above the desktop breakpoint', async ({ page }) => {
    test.setTimeout(ciTimeout(75_000));
    const panes = [
      { x: 0, y: 0, width: 708, height: 900, left: 0, top: 0, right: 708, bottom: 900 },
      { x: 732, y: 0, width: 708, height: 900, left: 732, top: 0, right: 1440, bottom: 900 },
    ];
    await page.addInitScript(segments => {
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
    }, panes);
    const chooser = await openChooser(page);
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
    for (const id of previewIds) {
      const card = previewCard(chooser, id);
      await expect(card.locator('source')).toHaveCount(0);
      await expectImage(card, id, false);
    }
  });

  test('a failed poster restores its own panorama without changing neighboring cards', async ({ page }) => {
    test.setTimeout(ciTimeout(70_000));
    const broken = previewIds[0];
    await page.route('**' + posterPath(broken), route => route.fulfill({ status: 404, body: '' }));
    const chooser = await openChooser(page);
    const card = previewCard(chooser, broken);
    await expectImage(card, broken, false);
    await expect(card.locator('source')).toHaveCount(0);
    await expectImage(previewCard(chooser, previewIds[1]), previewIds[1], true);
  });
});

test.describe('mobile track gallery artwork', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('portrait keeps panoramas and landscape uses native tall posters', async ({ page }, info) => {
    test.setTimeout(ciTimeout(105_000));
    const desktopRequests = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname.includes('/track-posters/')) desktopRequests.push(request.url());
    });
    const chooser = await openChooser(page);
    for (const [width, height] of [[390, 844], [844, 390]]) {
      if (width !== 390) await resizeTo(page, width, height);
      const tall = width > height;
      for (const [id, , file, dimensions] of rebuiltPosters.filter(([id]) => !previewIds.includes(id))) {
        const card = chooser.locator('[data-track="' + id + '"]');
        await card.scrollIntoViewIfNeeded();
        await expect.poll(() => card.locator('img').evaluate(async element => {
          await element.decode();
          return [new URL(element.currentSrc).pathname, element.naturalWidth, element.naturalHeight];
        })).toEqual(tall
          ? [expect.stringContaining('/feature-assets/track-posters/' + file), ...dimensions]
          : [expect.stringContaining(bannerPath(id)), 1136, 410]);
      }
      for (const id of previewIds) await expectImage(previewCard(chooser, id), id, tall);
      if (!tall) expect(desktopRequests).toEqual([]);
      if (process.env.MOTORSPORT_VISUAL) await chooser.screenshot({ path: info.outputPath('upcoming-panoramas-' + width + '.png'), scale: 'css' });
    }
  });
});
