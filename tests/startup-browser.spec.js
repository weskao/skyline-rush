import { test, expect } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { QUALITY_STORAGE_KEY } from '../src/device-quality.ts';
import { CURRENT_RELEASE, UPCOMING } from '../src/release-notes.ts';

test.use({ startupSeen: false });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!location.origin.startsWith('http')) return;
    localStorage.setItem('skyline-rush-music', 'off');
    localStorage.setItem('skyline-rush-sound', 'off');
  });
});
const enter = page => page.getByRole('button', { name: 'Enter game', exact: true });

for (const [width, height, locale, caption, enterLabel] of [
  [1440, 900, 'en', "What's new", 'Enter game'],
  [390, 844, 'zh-TW', '查看更新', '進入遊戲'],
  [844, 390, 'zh-TW', '查看更新', '進入遊戲'],
]) {
  test.describe(`startup release notes at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: height !== 900, hasTouch: height !== 900, whatsNewSeen: false });

    test('shares the version action with Home and clears its unread badge after reading', async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
      await page.goto('/');
      const launch = page.getByRole('button', { name: enterLabel, exact: true });
      await expect(launch).toBeVisible();
      const startup = page.locator('#startup');
      const opener = startup.locator('#whats-new-open');
      const dialog = page.locator('#whats-new-screen');
      await expect(opener).toBeVisible();
      const version = await opener.locator('.build-version-number').innerText();
      expect(version).toMatch(/^v\d+\.\d+\.\d+$/);
      await expect(opener).toHaveAccessibleName(`${caption} · ${version}`);
      await expect(opener.locator('.build-version-caption')).toBeVisible();
      await expect(opener.locator('.build-version-caption')).toHaveText(caption);
      await expect(page.locator('#app')).toHaveAttribute('inert', '');
      const unreadBadge = opener.locator('.release-tab-unread');
      await expect(unreadBadge).toBeVisible();
      const [box, launchBox, badge] = await Promise.all([opener, launch, unreadBadge].map(locator => locator.boundingBox()));
      expect(Math.abs(box.x + box.width / 2 - width / 2), 'version centered in the viewport').toBeLessThanOrEqual(1);
      expect(Math.abs(height - box.y - box.height - 4), 'version sits at the bottom edge').toBeLessThanOrEqual(1);
      expect(box.height, 'version tap target').toBeGreaterThanOrEqual(44);
      expect(badge.y, 'badge clears Enter game').toBeGreaterThan(launchBox.y + launchBox.height);
      expect(badge.y + badge.height).toBeLessThan(box.y + box.height / 3);
      // The badge is a text-free dot (80f10fd1): its fill and ring are its colors; text `color` is only inherited.
      const badgeStyle = el => {
        const { backgroundColor, boxShadow, width, height } = getComputedStyle(el);
        return { backgroundColor, boxShadow, width, height };
      };
      const openerBadgeStyle = await unreadBadge.evaluate(badgeStyle);
      if (height === 900) await opener.press('Enter');
      else await opener.tap();
      await expect(dialog).toBeVisible();
      const currentTab = dialog.locator(`.release-tab[data-version="${version.slice(1)}"]`);
      if (await currentTab.getAttribute('aria-selected') === 'false') await currentTab.click();
      await expect(dialog.locator('#release-version')).toHaveText(version);
      await expect(currentTab.locator('.release-tab-unread')).toHaveCount(0);
      // Reading the current version clears only that tab; other published versions still keep the Home dot lit.
      const unreadTabs = dialog.locator('.release-tab:has(.release-tab-unread)');
      await expect(unreadTabs.first()).toBeVisible();
      await expect(unreadBadge).toBeVisible();
      expect(openerBadgeStyle, 'unread badges use the same colors and dimensions').toEqual(await unreadTabs.first().locator('.release-tab-unread').evaluate(badgeStyle));
      const unreadVersions = await unreadTabs.evaluateAll(tabs => tabs.map(tab => tab.dataset.version));
      for (const unreadVersion of unreadVersions) {
        const tab = dialog.locator(`.release-tab[data-version="${unreadVersion}"]`);
        await tab.click();
        await expect(tab.locator('.release-tab-unread')).toHaveCount(0);
      }
      await expect(unreadTabs).toHaveCount(0);
      await expect(unreadBadge).toBeHidden();
      if (height === 900) await page.keyboard.press('Escape');
      else await dialog.locator('#release-close').tap();
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(unreadBadge).toBeHidden();
      await expect(startup).toBeVisible();
      await launch.click();
      await expect(startup).toBeHidden();
      const origin = await page.evaluate(() => performance.timeOrigin);
      await page.locator('.brand:visible, .intro-wordmark:visible').first().click();
      await expect(startup).toBeHidden();
      await expect(page.locator('#intro')).toBeVisible();
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
      const lobbyOpener = page.locator('.bottomline #whats-new-open');
      await expect(lobbyOpener).toHaveAccessibleName(`${caption} · ${version}`);
      await expect(lobbyOpener.locator('.build-version-caption')).toBeVisible();
      await expect(lobbyOpener.locator('.release-tab-unread')).toBeHidden();
      await expect(dialog).toBeHidden();
      await lobbyOpener.click();
      await expect(dialog).toBeVisible();
    });
  });
}

test.describe('mobile startup dock', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('keeps Enter near the bottom through browser height changes and rotation', async ({ page }) => {
    await page.goto('/');
    const launch = page.locator('#startup-enter');
    const version = page.locator('#startup #whats-new-open');
    await expect(launch).toBeVisible();
    await expect(version).toBeVisible();
    const initial = await launch.boundingBox();
    for (const [width, height] of [[390, 844], [390, 700], [844, 390], [743, 340], [320, 568], [390, 844]]) {
      await page.setViewportSize({ width, height });
      const [button, footer] = await Promise.all([launch.boundingBox(), version.boundingBox()]);
      const gap = footer.y - button.y - button.height;
      expect(button.y, `Enter stays in the lower half at ${width}x${height}`).toBeGreaterThanOrEqual(height / 2);
      expect(gap, `Enter clears the footer at ${width}x${height}`).toBeGreaterThanOrEqual(7);
      expect(gap, `Enter remains near the footer at ${width}x${height}`).toBeLessThanOrEqual(60);
      expect(button.height).toBeGreaterThanOrEqual(44);
    }
    const restored = await launch.boundingBox();
    expect(Math.abs(restored.y - initial.y)).toBeLessThanOrEqual(1);
    await launch.click();
    await expect(page.locator('#startup')).toBeHidden();
  });
});

// One spot and one look for the What's new chip on every device; folds use a dedicated right rail.
const VERTICAL_FOLD = [{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }];
const HORIZONTAL_FOLD = [{ left: 0, top: 0, width: 900, height: 338 }, { left: 0, top: 362, width: 900, height: 338 }];
// Preserve the established dock coordinates outside the short-landscape fix, including both hinge layouts.
for (const [width, height, dockLeft, dockBottom, dockWidth, segments, name] of [
  [390, 844, 31, 76, 328], [844, 390, 42, 56, 248],
  [768, 1024, 220, 90, 328], [1024, 768, 348, 69, 328],
  [1440, 900, 86, 81, 328], [1920, 1080, 112, 97, 328],
  [900, 700, 32, 63, 328, VERTICAL_FOLD, 'vertical fold'],
  [900, 700, 54, 56, 328, HORIZONTAL_FOLD, 'horizontal fold'],
]) {
  test(`What's new chip keeps one spot and look from loading to Home at ${name ?? `${width}x${height}`}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(value => {
      if (value) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: value } });
      const requestFrame = window.requestAnimationFrame.bind(window);
      const queued = [];
      window.requestAnimationFrame = callback => queued.push(callback);
      window.releaseStartupFrames = () => {
        window.requestAnimationFrame = requestFrame;
        queued.forEach(requestFrame);
      };
    }, segments ?? null);
    await page.goto('/');
    const startup = page.locator('#startup');
    await expect(startup).toHaveAttribute('data-stage', '2');
    await expect(enter(page)).toBeHidden();
    const look = el => {
      const chip = getComputedStyle(el), pill = getComputedStyle(el, '::before'), box = el.getBoundingClientRect();
      return { box: [box.x, box.y, box.width, box.height].map(Math.round), font: chip.font, color: chip.color,
        fill: pill.backgroundColor, edge: pill.borderTopColor, radius: pill.borderTopLeftRadius };
    };
    const loading = startup.locator('#whats-new-open');
    await expect(loading, 'chip shows while the game is still loading').toBeVisible();
    const assertDock = async action => {
      await expect(action).toBeVisible();
      const box = await action.boundingBox();
      expect(Math.abs(box.x - dockLeft), 'dock retains its horizontal anchor').toBeLessThanOrEqual(1);
      expect(Math.abs(box.width - dockWidth), 'dock retains its width').toBeLessThanOrEqual(1);
      expect(Math.abs(height - box.y - box.height - dockBottom), 'dock retains its bottom inset').toBeLessThanOrEqual(1);
      expect(box.height, 'action retains its touch target').toBeGreaterThanOrEqual(44);
    };
    await assertDock(startup.locator('#startup-progress'));
    const atStartup = await loading.evaluate(look);
    const [x, y, w, h] = atStartup.box;
    if (segments) {
      expect(x + w, 'folded chip stays in the dedicated right rail').toBe(width - 12);
      expect(y + h, 'folded chip has the same safe inset as Home').toBe(height - 12);
      expect(segments.some(pane => x >= pane.left && x + w <= pane.left + pane.width &&
        y >= pane.top && y + h <= pane.top + pane.height), 'chip stays wholly clear of the hinge').toBe(true);
    } else {
      expect(Math.abs(x + w / 2 - width / 2), 'centered in the viewport').toBeLessThanOrEqual(1);
      expect(Math.abs(height - 4 - (y + h)), 'at the bottom edge').toBeLessThanOrEqual(1);
    }
    await page.evaluate(() => window.releaseStartupFrames());
    await expect(enter(page)).toBeEnabled();
    await assertDock(enter(page));
    await enter(page).click();
    await expect(startup).toBeHidden();
    const home = page.locator('.bottomline #whats-new-open');
    await expect(home).toBeVisible();
    expect(await home.evaluate(look), 'Home chip matches the startup chip').toEqual(atStartup);
    if (segments) {
      const actions = await page.locator('.intro-actions').boundingBox();
      const start = await page.locator('#start-button').boundingBox();
      for (const control of [actions, start]) {
        expect(control.x + control.width <= x || x + w <= control.x ||
          control.y + control.height <= y || y + h <= control.y, 'the chip leaves the driving actions clear').toBe(true);
      }
      await home.click({ trial: true });
    }
  });
}

for (const [locale, caption, enterLabel] of [
  ['en', "What's new", 'Enter game'], ['zh-TW', '查看更新', '進入遊戲'],
]) {
  test.describe(`390px tabletop release chip in ${locale}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, whatsNewSeen: false });
    test('keeps its full accessible label and clears the Home actions', async ({ page }) => {
      await page.addInitScript(locale => {
        localStorage.setItem('skyline-rush-locale', locale);
        Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: [
          { left: 0, top: 0, width: 390, height: 410 }, { left: 0, top: 434, width: 390, height: 410 },
        ] } });
      }, locale);
      await page.goto('/');
      await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'horizontal');
      const loading = page.locator('#startup #whats-new-open');
      const version = await loading.locator('.build-version-number').innerText();
      const box = async (chip) => {
        await expect(chip).toBeVisible();
        await expect(chip).toHaveAccessibleName(`${caption} · ${version}`);
        await expect(chip.locator('.build-version-caption')).toHaveText(caption);
        const width = Number.parseFloat(await chip.evaluate(el => getComputedStyle(el).maxInlineSize));
        expect(width).toBe(150);
        return chip.evaluate(el => {
          const r = el.getBoundingClientRect();
          return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom) };
        });
      };
      const startupBox = await box(loading);
      expect(startupBox.right).toBe(378);
      expect(startupBox.bottom).toBe(832);
      await page.getByRole('button', { name: enterLabel, exact: true }).click();
      await expect(page.locator('#startup')).toBeHidden();
      const home = page.locator('.bottomline #whats-new-open');
      expect(await box(home)).toEqual(startupBox);
      const actions = await page.locator('.intro-actions').boundingBox();
      expect(actions.x + actions.width).toBeLessThanOrEqual(startupBox.x);
      const dialog = page.locator('#whats-new-screen');
      if (CURRENT_RELEASE?.version === UPCOMING) {
        // Unreleased notes never auto-open or mark the released notes read.
        await expect(dialog).toBeHidden();
        await expect(home.locator('.release-tab-unread')).toBeVisible();
        await home.tap();
        await expect(dialog.getByRole('tab', { selected: true })).toHaveAttribute('data-version', UPCOMING);
      } else {
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('tab', { selected: true })).toHaveAttribute('data-version', version.slice(1));
      }
      await dialog.locator('#release-close').tap();
      await expect(dialog).toBeHidden();
      await home.tap();
      await expect(dialog).toBeVisible();
    });
  });
}

test('saved Chinese appears before the startup module can load', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-locale', 'zh-TW'));
  await page.route('**/assets/*.js', route => route.abort());
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
  await expect(page.getByText('載入遊戲', { exact: true })).toBeVisible();
  await expect(page.getByText('駛出公路，飛向天際', { exact: true })).toBeVisible();
  await expect(page.getByText('Loading game', { exact: true })).toBeHidden();
});

test('paints before scripts, waits for a rendered frame and enters the lobby via keyboard', async ({ page }) => {
  await page.addInitScript(() => {
    const requestFrame = window.requestAnimationFrame.bind(window);
    const queued = [];
    window.requestAnimationFrame = callback => queued.push(callback);
    window.releaseStartupFrames = () => {
      window.requestAnimationFrame = requestFrame;
      queued.forEach(requestFrame);
    };
  });
  let unblock;
  const blocked = new Promise(resolve => { unblock = resolve; });
  await page.route('**/assets/*.js', async route => { await blocked; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  try {
    await expect(page.getByRole('heading', { name: 'Skyline Rush', exact: true })).toBeVisible();
    await expect(page.getByText('Loading game', { exact: true })).toBeVisible();
    await expect(enter(page)).toBeHidden();
  } finally {
    unblock();
  }
  await expect(page.locator('#startup')).toHaveAttribute('data-stage', '2');
  await expect(enter(page)).toBeHidden();
  await page.evaluate(() => window.releaseStartupFrames());
  await expect(enter(page)).toBeEnabled();
  await enter(page).press('Enter');
  await expect(page.locator('#startup')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Start race', exact: true })).toBeEnabled();
  await expect(page.locator('#race-status')).not.toHaveText('RACING');
  // A new page load covers the half-built lobby again instead of revealing it.
  await page.reload();
  await expect(page.locator('#startup')).toBeVisible();
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await page.evaluate(() => window.releaseStartupFrames());
  await expect(enter(page)).toBeEnabled();
});

test('renderer failure replaces progress with a retry action', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
    };
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
  await expect(enter(page)).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
});

test('keeps localised text and touch targets in bounds through rotation and fold', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('skyline-rush-locale', 'zh-TW'));
  await page.setViewportSize({ width: 390, height: 844 });
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/main-*.js', async route => { await blocked; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  const button = page.getByRole('button', { name: '進入遊戲', exact: true });
  const progress = page.locator('#startup-progress');
  const heading = page.locator('#startup-title');
  const subtitle = page.getByText('駛出公路，飛向天際', { exact: true });
  const art = page.locator('#startup picture img');
  const assertBounds = async (width, height) => {
    await expect(subtitle).toBeVisible({ timeout: ciTimeout(4000) });
    const titleBox = await heading.boundingBox();
    const subtitleBox = await subtitle.boundingBox();
    const progressBox = await progress.boundingBox();
    for (const box of [titleBox, subtitleBox, progressBox]) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
    }
    expect(progressBox.height).toBeGreaterThanOrEqual(44);
    expect(titleBox.y + titleBox.height).toBeLessThan(subtitleBox.y);
    expect(subtitleBox.y + subtitleBox.height).toBeLessThan(progressBox.y);
  };
  const setSegments = segments => page.evaluate(value => {
    Object.defineProperty(window, 'viewport', { configurable: true, value: { segments: value } });
    window.dispatchEvent(new Event('resize'));
  }, segments);
  try {
    for (const [width, height, asset] of [
      [320, 568, 'portrait'], [390, 844, 'portrait'], [844, 390, 'wide'], [345, 206, 'wide'],
      [768, 1024, 'square'], [1024, 768, 'square'], [1440, 900, 'wide'], [1920, 1080, 'wide'],
    ]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => art.evaluate(img => img.currentSrc)).toContain('startup-' + asset);
      await assertBounds(width, height);
    }
    await page.setViewportSize({ width: 900, height: 700 });
    await setSegments([{ left: 0, top: 0, width: 438, height: 700 }, { left: 462, top: 0, width: 438, height: 700 }]);
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'vertical');
    await assertBounds(438, 700);
    await setSegments([{ left: 0, top: 0, width: 900, height: 338 }, { left: 0, top: 362, width: 900, height: 338 }]);
    await expect(page.locator('body')).toHaveAttribute('data-fold-axis', 'horizontal');
    await assertBounds(900, 700);
    expect(await subtitle.boundingBox().then(box => box.y + box.height)).toBeLessThan(338);
    expect(await progress.boundingBox().then(box => box.y)).toBeGreaterThan(362);
  } finally {
    release();
  }
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('#startup')).toBeHidden();
});

test('scales the camera and road motion with existing graphics quality and reduced motion', async ({ page }) => {
  await page.addInitScript(key => {
    if (sessionStorage.getItem('test-initial-quality')) return;
    sessionStorage.setItem('test-initial-quality', '1');
    localStorage.setItem(key, JSON.stringify({ quality: 'high', enabled: true }));
  }, QUALITY_STORAGE_KEY);
  // Measure the opening while the game chunk is still pending, before WebGL or the lobby can affect it.
  await page.route('**/assets/main-*.js', () => {});
  const startup = page.locator('#startup');
  await page.goto('/', { waitUntil: 'commit' });
  await expect(startup).toHaveAttribute('data-motion', 'high');
  const motes = page.locator('.startup-motes > i:visible');
  const road = page.locator('.startup-road > i:visible');
  const camera = page.locator('.startup-art img');
  await expect(motes).toHaveCount(7);
  await expect(road).toHaveCount(4);
  await expect(camera).toHaveCSS('animation-name', 'startup-camera');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(motes).toHaveCount(0);
  await expect(road).toHaveCount(0);
  await expect(camera).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const [tier, count, roadCount] of [['medium', 3, 2], ['low', 0, 0]]) {
    await page.evaluate(([key, quality]) => localStorage.setItem(key, JSON.stringify({ quality, enabled: true })), [QUALITY_STORAGE_KEY, tier]);
    await page.reload({ waitUntil: 'commit' });
    await expect(startup).toHaveAttribute('data-motion', tier);
    await expect(motes).toHaveCount(count);
    await expect(road).toHaveCount(roadCount);
    await expect(camera).toHaveCSS('animation-name', 'none');
  }
});

test('a context loss during entry keeps the retry screen visible and the lobby inert', async ({ page }) => {
  await page.goto('/');
  await expect(enter(page)).toBeVisible();
  await enter(page).evaluate(button => {
    button.addEventListener('click', () => {
      document.querySelector('#world').dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    }, { once: true });
  });
  await enter(page).press('Enter');
  const retry = page.getByRole('button', { name: 'Retry', exact: true });
  await expect(retry).toBeVisible();
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.effect?.target?.id !== 'startup'));
  await expect(retry).toBeVisible();
  await expect(page.locator('#startup')).toHaveCSS('opacity', '1');
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
});

test('the landscape home lifts its controls without animating the fixed-rail ancestors', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() => {
    window.homeArrivalFrames = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (options?.id === 'home-arrival') window.homeArrivalFrames.push([this.id, frames[0].translate]);
      return animate.call(this, frames, options);
    };
  });
  await page.goto('/');
  await expect(enter(page)).toBeEnabled();
  await page.locator('#startup').evaluate(screen => { screen.dataset.motion = 'medium'; });
  await enter(page).press('Enter');
  await expect(page.locator('#startup')).toBeHidden();
  await expect(page.locator('#start-button')).toBeFocused();
  const arrivals = await page.evaluate(() => window.homeArrivalFrames);
  expect(arrivals).toEqual(expect.arrayContaining([
    ['race-mode-picker', '0 6px'], ['start-button', '0 6px'], ['garage-button', '0 6px'],
  ]));
  expect(arrivals.map(([id]) => id)).not.toContain('intro');
  await expect(page.locator('#intro')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('#start-button')).toHaveCSS('translate', 'none');
});

test('slow startup fills continuously, the Enter hover changes appearance, and desktop starts off-screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      if (options?.id === 'startup-progress-fill' && frames.at(-1).transform === 'scaleX(1)') {
        // After the caller pins its start time, which would otherwise resume it.
        queueMicrotask(() => {
          animation.pause();
          animation.currentTime = 100;
          window.finalFill = animation;
        });
      }
      if (options?.id === 'startup-ready-hold') {
        animation.pause();
        animation.currentTime = 0;
        window.readyHold = animation;
      }
      return animation;
    };
  });
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/main-*.js', async route => { await blocked; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  const fill = page.locator('#startup-fill');
  const sweep = () => fill.evaluate(el => getComputedStyle(el, '::after').animationName);
  const scaleAt = time => fill.evaluate((element, ms) => {
    const animation = element.getAnimations().find(animation => animation.id === 'startup-progress-fill');
    animation.pause();
    animation.currentTime = ms;
    return new DOMMatrixReadOnly(getComputedStyle(element).transform).a;
  }, time);
  try {
    await expect(page.locator('#startup')).toHaveAttribute('data-motion', 'low');
    const first = await scaleAt(1000);
    expect(await sweep()).toBe('startup-ignition');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await sweep()).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('#startup').evaluate(el => { el.dataset.motion = 'off'; });
    expect(await sweep()).toBe('none');
    await page.locator('#startup').evaluate(el => { el.dataset.motion = 'low'; });
    const later = await scaleAt(4500);
    expect(first).toBeGreaterThan(.03);
    expect(later).toBeGreaterThan(first);
    expect(later).toBeLessThan(1);
    await expect(enter(page)).toBeHidden();
  } finally {
    release();
  }

  await page.waitForFunction(() => Boolean(window.finalFill));
  await expect(page.locator('#startup-status')).toHaveText('Preparing 3D scene');
  expect(await fill.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).a)).toBeLessThan(1);
  await page.evaluate(() => window.finalFill.finish());
  await expect(page.locator('#startup-status')).toHaveText('Ready to race');
  expect(await sweep()).toBe('none');
  await expect(fill).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await expect(enter(page)).toBeHidden();
  await page.evaluate(() => window.readyHold.finish());
  const button = enter(page);
  await expect(button).toBeEnabled();
  const normal = await button.evaluate(element => getComputedStyle(element).backgroundImage);
  await button.hover();
  expect(await button.evaluate(element => getComputedStyle(element).backgroundImage)).not.toBe(normal);
  expect(await button.evaluate(element => getComputedStyle(element, '::before').animationName)).toBe('startup-hover-sweep');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await button.evaluate(element => getComputedStyle(element, '::before').animationName)).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  await page.evaluate(() => {
    const splash = document.querySelector('#startup');
    splash.dataset.motion = 'medium';
    const animate = splash.animate.bind(splash);
    splash.animate = (...args) => {
      window.arrivalEdges = {
        intro: document.querySelector('.lobby-race-heading').getBoundingClientRect().right,
        settings: document.querySelector('#settings-button').getBoundingClientRect().left,
        viewport: window.innerWidth,
      };
      return animate(...args);
    };
  });
  await button.press('Enter');
  await expect(page.locator('#startup')).toBeHidden();
  const edges = await page.evaluate(() => window.arrivalEdges);
  expect(edges.intro).toBeLessThanOrEqual(0);
  expect(edges.settings).toBeGreaterThanOrEqual(edges.viewport);
  await expect(page.locator('#start-button')).toBeFocused();
});

test('startup wordmark is prominent on desktop and centered in portrait', async ({ page }) => {
  await page.goto('/');
  const heading = page.locator('#startup').getByRole('heading', { name: 'Skyline Rush', exact: true });
  const art = heading.locator('.startup-wordmark-art');
  await expect(art).toBeVisible();
  // Inspect the decoded pixels, not just the img rectangle: a centered box can
  // still contain a visibly offset word. Ignore the dark shadow and accent rules.
  const lineCenters = await art.evaluate(async img => {
    await img.decode();
    const { naturalWidth: width, naturalHeight: height } = img;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    return [[7, 29], [39, 62]].map(([top, bottom]) => {
      let left = width;
      let right = -1;
      for (let y = top; y < bottom; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          if (pixels[i + 3] > 128 && pixels[i] > 90) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      }
      return { span: right - left, offset: (left + right + 1 - width) / 2 };
    });
  });
  for (const { span, offset } of lineCenters) {
    expect(span).toBeGreaterThan(100);
    expect(Math.abs(offset), 'glyphs centered inside each SVG line').toBeLessThanOrEqual(3);
  }

  const center = rect => rect.x + rect.width / 2;
  for (const [width, height] of [[1440, 900], [1920, 1080], [390, 844], [320, 480], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const [logo, tagline, dock] = await Promise.all([
      art.boundingBox(), page.locator('#startup-tagline').boundingBox(),
      page.locator('.startup-dock').boundingBox(),
    ]);
    if (width > 1000) expect(logo.width, 'larger desktop lockup').toBeGreaterThanOrEqual(width === 1440 ? 380 : 470);
    if (width < height) {
      expect(Math.abs(center(logo) - width / 2)).toBeLessThanOrEqual(1);
      expect(Math.abs(center(tagline) - width / 2)).toBeLessThanOrEqual(1);
    }
    if (width === 844) expect(logo.width, 'short landscape stays compact').toBeLessThanOrEqual(53 * height / 100 + 1);
    expect(logo.x).toBeGreaterThanOrEqual(0);
    expect(logo.x + logo.width).toBeLessThanOrEqual(width);
    expect(logo.y + logo.height).toBeLessThan(tagline.y);
    expect(tagline.y + tagline.height).toBeLessThan(dock.y);
  }
});

for (const [locale, label] of [['en', 'Beyond the road'], ['zh-TW', '駛出公路，飛向天際']]) {
  test(`startup tagline in ${locale} centers its visible text under the wordmark`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('skyline-rush-locale', value), locale);
    await page.goto('/');
    const tagline = page.locator('#startup-tagline');
    await expect(tagline).toHaveText(label);
    await expect(page.locator('.startup-wordmark-art')).toBeVisible();
    for (const [width, height] of [[1440, 900], [390, 844], [320, 480], [844, 390]]) {
      await page.setViewportSize({ width, height });
      const alignment = await tagline.evaluate(node => {
        const art = document.querySelector('.startup-wordmark-art').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(node);
        const text = range.getBoundingClientRect();
        return { delta: text.left + text.width / 2 - art.left - art.width / 2, gap: text.top - art.bottom, lines: range.getClientRects().length };
      });
      expect(Math.abs(alignment.delta), `text center at ${width}×${height}`).toBeLessThanOrEqual(2);
      expect(alignment.gap).toBeGreaterThan(0);
      expect(alignment.lines).toBe(1);
    }
  });
}
