import { toggleSettingsSection } from './helpers/settings-browser.js';
import { test as gameplayTest } from './helpers/gameplay-browser.js';
import { expect } from '@playwright/test';
import { ciTimeout } from './helpers/ci.js';
import { resizeTo } from './helpers/viewport.js';
import { settled } from './helpers/test.js';
import { clickLobbyOption } from './helpers/home-lobby.js';
// CI speed: the four touch sizes without a fold share one booted page per (locale, HUD) pair and are resized in place; each size is
// also freshly booted in one pair. Desktop and the two fold layouts keep their own boot (touch/fold are fixed per browser context).

// Real bounding boxes of every top-level in-race HUD block must never intersect or touch (gap >= 2 CSS px),
// while racing with an event callout up, then with a collision report up, and while paused, in both HUD modes and
// both locales. The callout and the collision report never show together (callouts wait out the report).
// The fold sizes inject the Viewport Segments API exactly as tests/foldable-layout-browser.spec.js does.
const MIN_GAP = 2;
const COMPACT_HEIGHT = 44;
const LEADERBOARD_PHONE_HEIGHT = 50;
const HUD = ['.brand', '.route-heading', '.toolbar', '.aero-tools', '.airflow-hud', '.race-progress', '.progress-bar', '.mode-indicator',
  '.position-stat', '.speedometer', '.flight-telemetry', '#nitro-status', '.event-callout', '.leaderboard',
  '.race-route-map', '.impact-report', '#touch-controls [data-control]'];
// The pause panel is meant to cover the HUD; it must only stay clear of the top-bar controls and language picker.
const PAUSE_PANEL = '.race-overlay .overlay-content';
const PAUSE_CLEAR_OF = ['.brand', '.toolbar', '.aero-tools'];

/**
 * Runs in the page as one synchronous snapshot (no frame can run inside it): names every intersecting or touching pair of
 * visible, non-nested HUD blocks. `keep` lists transient overlays the game just raised (asserted visible beforehand): a slow
 * CI frame rate can end their ~1.4s life before this runs, so the same element with its real content is shown for the
 * snapshot and its hidden state restored afterwards. One that still cannot be measured is a failure, never a silent pass.
 * `clearOf` maps a selector to a rectangle (CSS px) it must not intersect.
 */
function collisions({ hud, pausePanel, pauseClearOf, minGap, keep = [], clearOf = {} }) {
  const restore = keep.map(selector => {
    const element = document.querySelector(selector);
    const wasHidden = element?.hidden;
    if (element) element.hidden = false;
    return () => { if (element) element.hidden = wasHidden; };
  });
  // Re-run the road-safe placement (src/race-feedback-placement.ts listens to resize) as the game does for each new callout.
  if (keep.length) dispatchEvent(new Event('resize'));
  const shown = element => {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (node.hidden || style.display === 'none' || style.visibility === 'hidden') return false;
      if (Number(style.opacity) === 0 && !node.getAnimations().length) return false;
    }
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const blocks = [];
  for (const selector of [...hud, pausePanel]) for (const element of document.querySelectorAll(selector)) {
    if (!shown(element)) continue;
    const label = selector.includes('[data-control]') ? `control:${element.dataset.control}` : selector;
    blocks.push({ label, element, rect: element.getBoundingClientRect() });
  }
  const found = [];
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
    const a = blocks[i], b = blocks[j];
    if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
    const panel = [a.label, b.label].includes(pausePanel);
    if (panel && !pauseClearOf.includes(a.label === pausePanel ? b.label : a.label)) continue;
    const gapX = Math.max(a.rect.left, b.rect.left) - Math.min(a.rect.right, b.rect.right);
    const gapY = Math.max(a.rect.top, b.rect.top) - Math.min(a.rect.bottom, b.rect.bottom);
    const gap = Math.max(gapX, gapY);
    if (gap < minGap) found.push(`${a.label} × ${b.label} (${gap < 0 ? 'overlap' : `gap ${gap.toFixed(1)}px`})`);
  }
  for (const selector of keep) if (!blocks.some(block => block.label === selector)) found.push(`${selector} could not be measured`);
  for (const [selector, area] of Object.entries(clearOf)) {
    const block = blocks.find(candidate => candidate.label === selector);
    if (block && block.rect.left < area.right && block.rect.right > area.left && block.rect.top < area.bottom && block.rect.bottom > area.top)
      found.push(`${selector} covers the road view (${['left', 'top', 'right', 'bottom'].map(side => block.rect[side].toFixed(0)).join(',')})`);
  }
  restore.forEach(undo => undo());
  return found;
}

const test = gameplayTest.extend({
  // An object, not a bare array: test.use() would read an array as a [value, options] fixture tuple.
  fold: [null, { option: true }],
  // Runs before gameplayPage navigates, so locale, HUD mode and fold segments apply on first paint.
  page: async ({ page, fold }, use) => {
    await page.addInitScript(segments => {
      if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      const pending = sessionStorage.getItem('hud-overlap-setup');
      if (pending) {
        const { locale, hud } = JSON.parse(pending);
        localStorage.setItem('skyline-rush-locale', locale);
        localStorage.setItem('skyline-rush-hud-mode', hud);
      }
    }, fold?.segments ?? null);
    await use(page);
  },
});

const SIZES = {
  desktop: { name: 'desktop', width: 1440, height: 900, touch: false },
  tablet: { name: 'tablet', width: 1024, height: 768, touch: true },
  phone: { name: 'phone portrait', width: 390, height: 844, touch: true },
  small: { name: 'small phone', width: 320, height: 740, touch: true },
  landscape: { name: 'phone landscape', width: 844, height: 390, touch: true },
  vertical: { name: 'vertical fold', width: 844, height: 390, touch: true, segments: [
    { left: 0, top: 0, width: 410, height: 390 }, { left: 434, top: 0, width: 410, height: 390 }] },
  horizontal: { name: 'horizontal fold', width: 600, height: 900, touch: true, segments: [
    { left: 0, top: 0, width: 600, height: 430 }, { left: 0, top: 460, width: 600, height: 440 }] },
};
// Viewport segments are injected per browser context (the fixture below), so each fold keeps its own boot. The four
// touch sizes share one booted page per (locale, HUD) pair: the test resizes in place and re-raises the callout and the
// collision report at each size. Every size is also reached by a fresh boot in one of the four pairs (BOOT_AT).
const LOCALE_HUDS = [['en', 'hybrid'], ['en', 'competitive'], ['zh-TW', 'hybrid'], ['zh-TW', 'competitive']];
const TOUCH_SIZES = [SIZES.tablet, SIZES.phone, SIZES.small, SIZES.landscape];
const BOOT_AT = [SIZES.tablet, SIZES.landscape, SIZES.phone, SIZES.small];
const GROUPS = [
  { name: 'desktop', sizes: [SIZES.desktop], boots: [SIZES.desktop], pairs: LOCALE_HUDS },
  { name: 'vertical fold', sizes: [SIZES.vertical], boots: [SIZES.vertical], pairs: LOCALE_HUDS },
  { name: 'horizontal fold', sizes: [SIZES.horizontal], boots: [SIZES.horizontal], pairs: LOCALE_HUDS },
  // Two tests, one per locale: each stays well inside its timeout on the slow runner.
  { name: 'touch en', sizes: TOUCH_SIZES, boots: BOOT_AT.slice(0, 2), pairs: LOCALE_HUDS.slice(0, 2) },
  { name: 'touch zh-TW', sizes: TOUCH_SIZES, boots: BOOT_AT.slice(2), pairs: LOCALE_HUDS.slice(2) },
];

/** Reloads into a fresh race for one locale and HUD mode, at the page's current size. */
async function bootRace(page, locale, hud, segments) {
  await page.evaluate(setup => sessionStorage.setItem('hud-overlap-setup', JSON.stringify(setup)), { locale, hud });
  await page.reload();
  if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await page.locator('#start-button').click();
  if (segments) await expect(page.locator('#touch-controls')).toHaveAttribute('data-fold-axis', /vertical|horizontal/);
  await expect.poll(() => page.evaluate(() => window.gameplay.race.phase), { timeout: ciTimeout(20_000) }).toBe('racing');
}

/** Racing with an event callout up, then with a collision report up, then paused: pushes every violation, named by size. */
async function measureHud(page, viewport, locale, hud, failures) {
  const label = `${viewport.width}x${viewport.height}/${locale}/${hud}`;
  // A NITRO activation raises the event callout, the transient overlay most likely to land on other blocks.
  const showCallout = await page.evaluate(async () => {
    const { race } = window.gameplay;
    const callout = document.querySelector('#event-callout');
    Object.assign(race.player, { x: 0, speed: 80, nitroTime: 4 });
    // Observe the real HUD on its own frames. A slow renderer can spend more than 15 wall-clock seconds before GO clears.
    const deadline = race.elapsed + 2;
    while (callout.hidden && race.phase === 'racing' && race.elapsed < deadline) await new Promise(requestAnimationFrame);
    return !callout.hidden;
  });
  expect(showCallout, 'NITRO callout appears in the same race').toBe(true);
  const args = { hud: HUD, pausePanel: PAUSE_PANEL, pauseClearOf: PAUSE_CLEAR_OF, minGap: MIN_GAP };
  // The canvas spans the hinge, but the road is framed on the right pane of a vertical fold and the upper pane of a horizontal fold.
  const scene = viewport.segments
    ? viewport.segments[viewport.segments[0].top === viewport.segments[1].top ? 1 : 0]
    : { left: 0, top: 0, width: viewport.width, height: viewport.height };
  const road = { left: scene.left + scene.width * 0.325, right: scene.left + scene.width * 0.675,
    top: scene.top + scene.height * 0.2, bottom: scene.top + scene.height * 0.72 };
  // The progress bar (.progress-bar; mode rows stay in .race-progress) and ROAD/FLIGHT mode chip dock at the edges too (persistent blocks must never sit on the road view).
  // Phones show only the three nearby leaderboard rows, docked beside POSITION off the road view; desktop and tablet keep all eight.
  const phone = viewport.touch && (viewport.width <= 760 || viewport.height <= 500);
  const calloutArgs = { ...args, keep: ['.event-callout'], clearOf: { '.event-callout': road, '.progress-bar': road, '.mode-indicator': road, ...(phone ? { '.leaderboard': road } : {}) } };
  for (const pair of await page.evaluate(collisions, calloutArgs)) failures.push(`${label}/racing: ${pair}`);
  // Compact, not a panel: the slim progress bar and the one-line mode chip each stay at most COMPACT_HEIGHT px tall.
  for (const [selector, height] of await page.evaluate(selectors => selectors.map(selector => {
    const element = document.querySelector(selector);
    return [selector, element && element.getClientRects().length ? element.getBoundingClientRect().height : Infinity];
  }), ['.progress-bar', '.mode-indicator'])) if (!(height <= COMPACT_HEIGHT)) failures.push(`${label}/racing: ${selector} ${height.toFixed(0)}px tall`);
  const board = await page.evaluate(() => {
    const element = document.querySelector('.leaderboard');
    if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden') return null;
    const rows = [...element.querySelectorAll('.racer')].filter(row => row.getClientRects().length);
    return { height: element.getBoundingClientRect().height, rows: rows.length, player: rows.some(row => row.classList.contains('is-player')) };
  });
  if (board && (phone || viewport.segments) && !(board.height <= LEADERBOARD_PHONE_HEIGHT && board.rows === 3 && board.player))
    failures.push(`${label}/racing: phone leaderboard ${board.height.toFixed(0)}px tall, ${board.rows} rows, player ${board.player}`);
  if (board && !phone && !viewport.segments && board.rows !== 8) failures.push(`${label}/racing: leaderboard shows ${board.rows} of 8 rows`);
  // A vehicle hit's report: the same record game.js writes in its collision handler.
  await page.evaluate(() => {
    const { race } = window.gameplay, car = race.player;
    car.impact = { kind: 'vehicle', intensity: 1, side: 1, speedLost: 8, x: car.x, altitude: 0, distance: car.distance, time: race.elapsed };
  });
  await expect(page.locator('#impact-report')).not.toHaveAttribute('hidden', '', { timeout: ciTimeout(5_000) });
  // The collision chip docks at an edge like the callout, never centred over the road. Only a short landscape, whose edges
  // are all HUD, may have it yield (style.visibility hidden); the red collision vignette and speed readout still show the hit.
  const yielded = await page.locator('#impact-report').evaluate(element => element.style.visibility === 'hidden');
  if (yielded && viewport.height > 500) failures.push(`${label}/impact: chip yielded on a ${viewport.width}x${viewport.height} screen`);
  for (const pair of await page.evaluate(collisions, { ...args, keep: yielded ? [] : ['.impact-report'], clearOf: { '.impact-report': road } })) failures.push(`${label}/impact: ${pair}`);
  await page.locator('#pause-button').click();
  await expect(page.locator(PAUSE_PANEL)).toBeVisible();
  for (const pair of await page.evaluate(collisions, args)) failures.push(`${label}/paused: ${pair}`);
}

for (const group of GROUPS) {
  const first = group.sizes[0];
  test.describe(group.sizes.length === 1 ? `${first.name} ${first.width}x${first.height}` : `${group.name} sizes`, () => {
    test.use({ viewport: { width: first.width, height: first.height }, hasTouch: first.touch, fold: first.segments ? { segments: first.segments } : null });

    test(`in-race HUD blocks never overlap or touch, racing and paused, ${[...new Set(group.pairs.map(([locale]) => locale))].join('/')}, ${[...new Set(group.pairs.map(([, hud]) => hud))].join('/')}`, async ({ gameplayPage: page }) => {
      test.setTimeout(ciTimeout(group.sizes.length === 1 ? 240_000 : 150_000));
      const failures = [];
      for (const [index, [locale, hud]] of group.pairs.entries()) {
        const boot = group.boots[index % group.boots.length];
        // The page boots at `boot` (a fresh layout), then visits every other size of the group in place.
        await resizeTo(page, boot.width, boot.height);
        await bootRace(page, locale, hud, boot.segments);
        for (const viewport of [boot, ...group.sizes.filter(size => size !== boot)]) {
          await test.step(`${viewport.width}x${viewport.height} ${locale}/${hud}`, async () => {
            if (viewport !== boot) {
              await resizeTo(page, viewport.width, viewport.height);
              // Resume the frozen race and clear last size's transient reports so the next ones are the game's own.
              await page.locator('#resume-button').click();
              await expect.poll(() => page.evaluate(() => window.gameplay.race.phase), { timeout: ciTimeout(10_000) }).toBe('racing');
              await page.evaluate(() => { for (const id of ['event-callout', 'impact-report']) document.getElementById(id).hidden = true; });
            }
            await measureHud(page, viewport, locale, hud, failures);
          });
        }
      }
      expect(failures).toEqual([]);
    });
  });
}

test.describe('callout raised during GO! 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  // The gauges now stay visible throughout countdown and GO!; a NITRO chip must remain clear of the
  // visible telemetry both before and after GO! hides. Keep this as one synchronous snapshot.
  test('the callout moves clear of the telemetry when the countdown hides', async ({ gameplayPage: page }) => {
    await page.locator('#start-button').click();
    await expect.poll(() => page.evaluate(() => window.gameplay.race.phase), { timeout: ciTimeout(20_000) }).toBe('racing');
    await expect(page.locator('#countdown')).toBeHidden();
    const result = await page.evaluate(async () => {
      const countdown = document.querySelector('#countdown'), callout = document.querySelector('#event-callout');
      const telemetry = document.querySelector('.flight-telemetry'), report = callout.querySelector('#action-report');
      const overlaps = () => { const a = callout.getBoundingClientRect(), b = telemetry.getBoundingClientRect();
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; };
      countdown.hidden = false;
      callout.querySelectorAll('[id$="-report"]').forEach(other => { other.hidden = true; });
      report.hidden = false;
      report.innerHTML = 'NITRO<span>FULL THROTTLE</span>';
      callout.dataset.kind = 'nitro';
      callout.hidden = false;
      dispatchEvent(new Event('resize')); // placement must account for visible countdown telemetry
      await Promise.resolve(); // flush refreshes the resize's own attribute writes queued, so only the countdown can move it next
      const telemetryHidden = getComputedStyle(telemetry).visibility === 'hidden', placedOverTelemetry = overlaps();
      countdown.hidden = true;
      await Promise.resolve(); // MutationObserver callbacks run in this microtask checkpoint, before any frame
      return { telemetryHidden, placedOverTelemetry, overlapsAfterGo: overlaps() };
    });
    // The countdown's telemetry is intentionally visible; both phases must remain collision-free.
    expect(result).toEqual({ telemetryHidden: false, placedOverTelemetry: false, overlapsAfterGo: false });
  });
});

// Phones keep the three nearby rows whatever the player's rank: first shows YOU and the two behind, last the two ahead and YOU.
test.describe('phone leaderboard nearby rows 844x390', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test('first and last place keep three rows that include YOU', async ({ gameplayPage: page }) => {
    await page.locator('#start-button').click();
    await expect.poll(() => page.evaluate(() => window.gameplay.race.phase), { timeout: ciTimeout(20_000) }).toBe('racing');
    const rows = () => page.evaluate(() => [...document.querySelectorAll('.leaderboard .racer')]
      .filter(row => row.getClientRects().length).map(row => row.classList.contains('is-player') ? 'YOU' : row.children[0].textContent));
    await page.evaluate(() => { const { race } = window.gameplay; race.player.distance = Math.max(...race.rivals.map(rival => rival.distance)) + 500; });
    await expect.poll(rows).toEqual(['YOU', '2', '3']);
    await page.evaluate(() => { const { race } = window.gameplay; race.player.distance = Math.min(...race.rivals.map(rival => rival.distance)) - 500; });
    await expect.poll(rows).toEqual(['6', '7', 'YOU']);
  });
});

// The Controls panel moves the touch controls (steering mode, hand, size, a custom drag): the leaderboard, progress bar,
// mode chip and collision chip must stay off every visible control and the slide pad afterwards.
const EDGE_HUD = ['.leaderboard', '.progress-bar', '.mode-indicator', '.impact-report'];
for (const { width, height, hud } of [{ width: 844, height: 390, hud: 'hybrid' }, { width: 390, height: 844, hud: 'competitive' }]) {
  test.describe(`touch controls moved by the Controls panel ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('edge HUD stays clear of controls after hand, steering, size and layout changes', async ({ gameplayPage: page, context }) => {
      test.setTimeout(ciTimeout(120_000));
      await page.evaluate(setup => sessionStorage.setItem('hud-overlap-setup', JSON.stringify(setup)), { locale: 'en', hud });
      await page.reload();
      if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
      await page.locator('#start-button').click();
      await expect.poll(() => page.evaluate(() => window.gameplay.race.phase), { timeout: ciTimeout(20_000) }).toBe('racing');
      await expect(page.locator('.leaderboard')).toBeVisible();
      const target = await page.locator('.leaderboard').boundingBox();
      await page.locator('#pause-button').click();
      await settled(page.locator('.overlay-content'));
      await toggleSettingsSection(page, 'driving');
      await page.locator('[data-controls="mode"][value="buttons"]').check();
      await page.locator('[data-controls="hand"][value="right"]').check();
      await page.locator('[data-controls="size"][value="L"]').check();
      await page.locator('#layout-edit').click();
      // Drag the action cluster's NITRO button onto the leaderboard's spot.
      const session = await context.newCDPSession(page);
      const nitro = await page.locator('[data-control="nitro"]').boundingBox();
      const touch = (type, points) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      await touch('touchStart', [{ id: 1, x: nitro.x + nitro.width / 2, y: nitro.y + nitro.height / 2 }]);
      await touch('touchMove', [{ id: 1, x: target.x + target.width / 2, y: target.y + target.height / 2 }]);
      await touch('touchEnd', []);
      await page.locator('#layout-done').click();
      await page.keyboard.press('p');
      await expect.poll(() => page.evaluate(() => window.gameplay.race.phase), { timeout: ciTimeout(10_000) }).toBe('racing');
      await expect(page.locator('#touch-controls')).toHaveAttribute('data-hand', 'right');
      await expect(page.locator('#touch-controls')).toHaveAttribute('data-size', 'L');
      await page.evaluate(() => {
        const { race } = window.gameplay, car = race.player;
        car.impact = { kind: 'vehicle', intensity: 1, side: 1, speedLost: 8, x: car.x, altitude: 0, distance: car.distance, time: race.elapsed };
      });
      await expect(page.locator('#impact-report')).not.toHaveAttribute('hidden', '', { timeout: ciTimeout(5_000) });
      const yielded = await page.locator('#impact-report').evaluate(element => element.style.visibility === 'hidden');
      const pairs = await page.evaluate(collisions, { hud: [...EDGE_HUD, '#touch-controls [data-control]', '.touch-pad'], pausePanel: PAUSE_PANEL,
        pauseClearOf: PAUSE_CLEAR_OF, minGap: MIN_GAP, keep: yielded ? [] : ['.impact-report'] });
      expect(pairs.filter(pair => EDGE_HUD.some(selector => pair.startsWith(`${selector} ×`) || pair.includes(`× ${selector} `)))).toEqual([]);
    });
  });
}

const foldHudTest = gameplayTest.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(segments => {
      Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      localStorage.setItem('skyline-rush-vfx', JSON.stringify({ quality: 'low' }));
    }, SIZES.horizontal.segments);
    await use(page);
  },
});
foldHudTest.use({ unlockedAccess: true, hasTouch: true, viewport: { width: 600, height: 900 }, reducedMotion: 'reduce' });

for (const [track, selector] of [
  ['coast', '[data-track="coast"]'],
  ['tokyo', '[data-track="tokyo"]'],
  ['frostbite-canyon', '[data-upcoming-track="frostbite-canyon"]'],
  ['volcanic-crown', '[data-upcoming-track="volcanic-crown"]'],
]) {
  foldHudTest(`${track} retains legible controls and telemetry on a stacked fold`, async ({ gameplayPage: page }) => {
    await clickLobbyOption(page, selector);
    await page.locator('#start-button').click();
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await expect(page.locator('#countdown')).toBeHidden();
    await expect(page.locator('#world')).toBeVisible();
    for (const selector of ['#speed', '#position', '#timer', '#fuel-meter']) {
      const widget = page.locator(selector);
      await expect(widget).toBeVisible();
      await expect.poll(async () => {
        const box = await widget.boundingBox();
        return (box.y >= 0 && box.y + box.height <= 430) || (box.y >= 460 && box.y + box.height <= 900);
      }).toBe(true);
    }
    for (const control of ['nitro', 'boost', 'fly']) {
      const button = page.locator(`[data-control="${control}"]`);
      await expect(button).toBeVisible();
      await expect.poll(() => button.evaluate(element => {
        const r = element.getBoundingClientRect();
        const rim = getComputedStyle(element, '::before');
        const flame = element.querySelector('.sprint-ready-effect');
        return r.width >= 44 && r.height >= 44 && r.top >= 461 && r.bottom < innerHeight &&
          rim.clipPath.includes('polygon') && (!flame || getComputedStyle(flame).display === 'none');
      })).toBe(true);
    }
    await page.screenshot({ path: foldHudTest.info().outputPath(`foldable-hud-${track}.png`), animations: 'disabled' });
  });
}

test.describe('tall portrait Competitive HUD', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Checkpoint Rush mode rows leave the live radar its own lane', async ({ gameplayPage: page }) => {
    await page.evaluate(() => sessionStorage.setItem('hud-overlap-setup', JSON.stringify({ locale: 'en', hud: 'competitive' })));
    await page.reload();
    if (await page.locator('#music-prompt').isVisible()) await page.locator('#music-no').click();
    await expect(page.locator('body')).toHaveAttribute('data-hud-mode', 'competitive');
    await clickLobbyOption(page, 'button[data-race-mode="checkpoint"]');
    await page.locator('#start-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing', { timeout: ciTimeout(30_000) });
    await expect(page.locator('#checkpoint-hud')).toBeVisible();
    await expect(page.locator('#race-route-map')).toBeVisible();
    const gap = await page.evaluate(() =>
      document.getElementById('race-route-map').getBoundingClientRect().left -
      document.querySelector('.race-progress').getBoundingClientRect().right);
    expect(gap).toBeGreaterThanOrEqual(MIN_GAP);
  });
});
