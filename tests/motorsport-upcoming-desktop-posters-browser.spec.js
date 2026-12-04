import { ciTimeout } from './helpers/ci.js';
import { expect, settled, test, waitForHome } from './helpers/test.js';
import { resizeTo } from './helpers/viewport.js';

const previewIds = ['dune-tempest', 'monsoon-ruins', 'skyfall-archipelago',
  'volcanic-crown', 'stormline-megacity', 'frostbite-canyon'];
const bannerPath = id => '/track-teasers/' + id + '.jpg';
const posterPath = id => '/feature-assets/track-posters/' + id + '-desktop.webp';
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
  })).toEqual([expect.stringContaining(candidate), ...(desktop ? [971, 1619] : [568, 205])]);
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

test.describe('compact track panoramas', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('both mobile orientations keep the same original panoramas', async ({ page }, info) => {
    test.setTimeout(ciTimeout(105_000));
    const chooser = await openChooser(page);
    for (const [width, height] of [[390, 844], [844, 390]]) {
      if (width !== 390) await resizeTo(page, width, height);
      for (const id of previewIds) await expectImage(previewCard(chooser, id), id, false);
      if (process.env.MOTORSPORT_VISUAL) await chooser.screenshot({ path: info.outputPath('upcoming-panoramas-' + width + '.png'), scale: 'css' });
    }
  });
});
