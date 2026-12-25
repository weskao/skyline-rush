import { test } from './helpers/gameplay-browser.js';
import { expect, waitForHome } from './helpers/test.js';
import { ciTimeout } from './helpers/ci.js';
import { readHudBoxes, expectHudBlocksApart } from './helpers/responsive-hud.js';

// One instrument deck on every device class: the live readouts share one plate shape, and no block sits on another.
const pane = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const DEVICES = [
  { name: 'phone portrait', width: 390, height: 844, touch: true, phone: true, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
  { name: 'pocket portrait', width: 320, height: 568, touch: true, phone: true },
  { name: 'phone landscape', width: 844, height: 390, touch: true, phone: true, insets: { top: 0, bottom: 21, left: 47, right: 47 } },
  { name: 'pocket landscape', width: 568, height: 320, touch: true, phone: true },
  { name: 'tablet landscape', width: 1024, height: 768, touch: true },
  { name: 'tablet portrait', width: 820, height: 1180, touch: true },
  { name: 'large tablet', width: 1366, height: 1024, touch: true },
  { name: 'book fold', width: 884, height: 1104, touch: true, segments: [pane(0, 0, 430, 1104), pane(454, 0, 430, 1104)] },
  { name: 'tabletop fold', width: 1104, height: 884, touch: true, segments: [pane(0, 0, 1104, 430), pane(0, 454, 1104, 430)] },
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'desktop', width: 1440, height: 900 },
];
// The competitive HUD adds the standings, and English the longest labels.
DEVICES.push(...['phone portrait', 'pocket portrait', 'phone landscape', 'tablet landscape', 'tablet portrait', 'laptop', 'desktop']
  .map(name => ({ ...DEVICES.find(device => device.name === name), name: `${name}, competitive`, hud: 'competitive', locale: 'en-US' })));
// A saved touch button keeps the brand in its corner and docks the clock over the map, where it needs its own plate.
DEVICES.push({ ...DEVICES[0], name: 'phone portrait, saved controls', phone: false, saved: { nitro: { x: .78, y: .45 } } });
// The tightest stack: large right-handed buttons, the dial above NITRO and the taller Chinese rank in 320px.
DEVICES.push({ name: 'shallow landscape, large right-handed', width: 740, height: 320, touch: true, phone: true, insets: { top: 0, bottom: 21, left: 62, right: 62 }, controls: { size: 'L', mode: 'buttons', hand: 'right', version: 1 } });
const PLATES = ['.position-stat', '#leaderboard', '#race-route-map', '.flight-telemetry'];

for (const { name, width, height, touch = false, phone = false, insets, segments, hud = 'hybrid', locale = 'zh-TW', saved, controls } of DEVICES) test.describe(`race deck · ${name}`, () => {
  test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale, reducedMotion: 'reduce', gameplaySearch: '?seed=12345' });
  test.beforeEach(async ({ page, browserName }) => {
    if (insets && browserName === 'chromium') await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets });
    await page.addInitScript(({ segments, hud, saved, controls }) => {
      if (segments) Object.defineProperty(window, 'viewport', { configurable: true, value: { segments } });
      if (saved) localStorage.setItem('skyline-rush-controls-layout-v2', JSON.stringify({ version: 3, portrait: saved, landscape: {} }));
      if (controls) localStorage.setItem('skyline-rush-controls', JSON.stringify(controls));
      localStorage.setItem('skyline-rush-hud-mode', hud);
      localStorage.setItem('skyline-rush-music', 'off');
      localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
    }, { segments, hud, saved, controls });
  });

  test('readouts share one plate, stay apart and leave the driver a way out', async ({ gameplayPage: page }, info) => {
    test.setTimeout(ciTimeout(110_000));
    await waitForHome(page);
    await page.locator('#start-button').click();
    await page.evaluate(() => { window.gameplay.race.countdown = .01; });
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'racing');
    await expect(page.locator('#countdown')).toBeHidden();
    await expect(page.locator('#touch-controls .is-positioned')).toHaveCount(saved ? 1 : 0);
    if (process.env.MOTORSPORT_VISUAL) await page.screenshot({ path: info.outputPath(`race-deck-${width}x${height}-${hud}.png`), scale: 'css' });

    const deck = await page.evaluate(selectors => {
      const seen = el => el?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const plates = selectors.flatMap(selector => {
        const el = document.querySelector(selector);
        if (!seen(el)) return [];
        // The chamfer is painted, not clipped: the rank plate has a child outside its box (the course progress).
        const cut = /linear-gradient\(225deg, rgba\(0, 0, 0, 0\) (\d+)px/.exec(getComputedStyle(el).backgroundImage);
        return [{ selector, cut: Number(cut?.[1] ?? 0) }];
      });
      const rank = document.querySelector('.position-stat');
      const r = rank.getBoundingClientRect(), bar = document.querySelector('.topbar .toolbar').getBoundingClientRect();
      const outside = [...rank.querySelectorAll('.stat-label, #position, #position-field-size, #race-clock, #style-score')]
        .filter(el => seen(el) && !getComputedStyle(el).backgroundImage.includes('225deg')) // a clock docked over the map has its own plate
        .filter(el => {
          const b = el.getBoundingClientRect();
          return b.left < r.left + 4 || b.right > r.right - 4 || b.top < r.top + 1 || b.bottom > r.bottom - 3;
        }).map(el => el.id || el.className);
      const board = document.querySelector('#leaderboard'), b = board.getBoundingClientRect();
      const underToolbar = seen(board) && b.right > bar.left && b.left < bar.right && b.top < bar.bottom && b.bottom > bar.top;
      const cut = seen(board) ? [...board.querySelectorAll('.racer > strong')].filter(el => seen(el) && el.scrollWidth > el.clientWidth).map(el => `${el.textContent} ${el.clientWidth}/${el.scrollWidth}`) : [];
      const spilled = ['#landscape-race-progress', '#race-clock'].map(selector => document.querySelector(selector)).filter(seen)
        .filter(plate => [...plate.querySelectorAll('*')].some(el => seen(el) && el.getBoundingClientRect().right > plate.getBoundingClientRect().right - parseFloat(getComputedStyle(plate).paddingRight))).map(plate => plate.id);
      const clock = document.querySelector('#race-clock');
      const beside = seen(clock) && clock.getBoundingClientRect().left < r.right && clock.getBoundingClientRect().top < document.querySelector('#position').getBoundingClientRect().bottom - 6;
      // The mode row (items, laps, knockouts) is empty in a quiet Classic race, but its lane is already laid out.
      const lane = document.querySelector('.race-progress').getBoundingClientRect(), map = document.querySelector('#race-route-map').getBoundingClientRect();
      const meets = block => lane.top < block.bottom && lane.top >= block.top - 60 && lane.left < block.right + 2 && lane.right > block.left - 2;
      const crowded = [seen(board) && meets(b) && `standings end ${b.right}, row starts ${lane.left}`, meets(map) && `map starts ${map.left}, row ends ${lane.right}`].filter(Boolean);
      // A transparent stop in a gradient is not enough: overlapping near-opaque faces still hide the road.
      const surface = el => {
        const style = getComputedStyle(el);
        const layers = style.backgroundImage.split(/, (?=linear-gradient)/).filter(layer => layer.includes('225deg'));
        const alpha = layers.reduce((total, layer) => {
          const stops = [...layer.matchAll(/rgba?\([^)]*\)/g)].map(([color]) => color.startsWith('rgba') ? Number(color.slice(5, -1).split(',').at(-1)) : 1);
          return 1 - (1 - total) * (1 - Math.max(0, ...stops));
        }, 0);
        return { alpha, backgroundColor: style.backgroundColor, opacity: style.opacity, filter: style.backdropFilter };
      };
      const shelf = document.querySelector('#landscape-race-progress');
      const left = { rank: surface(rank), board: seen(board) ? surface(board) : null, clock: surface(clock), shelf: seen(shelf) ? surface(shelf) : null };
      const driver = document.querySelector('#leaderboard .racer.is-player');
      return { left, rankBoardGap: seen(board) ? b.left - r.right : null, rankBoardTopDelta: seen(board) ? Math.abs(b.top - r.top) : null, plates, outside, beside, underToolbar, crowded, cut, spilled, driver: seen(driver) ? getComputedStyle(driver).boxShadow : null, rankTop: r.top, barBottom: bar.bottom, brand: seen(document.querySelector('.topbar .brand')) };
    }, PLATES);
    expect(deck.plates.length).toBeGreaterThanOrEqual(3);
    expect(deck.plates.filter(plate => plate.cut < 6), 'every readout sits on the shared chamfered plate').toEqual([]);
    expect(deck.left.rank.alpha, 'rank scrim leaves the scenery visible').toBeLessThanOrEqual(.42);
    expect(deck.left.rank.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(deck.left.rank.opacity, 'never fade the live text').toBe('1');
    if (deck.left.board) {
      expect(deck.left.board.alpha, 'standings retain a readable but translucent face').toBeGreaterThanOrEqual(.50);
      expect(deck.left.board.alpha, 'the standings must not obscure passing traffic').toBeLessThanOrEqual(.70);
      expect(deck.left.board.backgroundColor).toBe('rgba(0, 0, 0, 0)');
      expect(deck.left.board.opacity).toBe('1');
    }
    if (!touch && width >= 1400 && height >= 880 && deck.rankBoardGap !== null) {
      expect(deck.rankBoardGap, 'wide rank and standings are separated by a compact gap').toBeGreaterThanOrEqual(8);
      expect(deck.rankBoardGap).toBeLessThanOrEqual(18);
      expect(deck.rankBoardTopDelta, 'wide rank and standings align at the top').toBeLessThanOrEqual(2);
    }
    expect(deck.left.clock.filter, 'do not blur the live race canvas').toBe('none');
    expect(deck.outside, 'rank, clock and style stay inside their plate').toEqual([]);
    expect(deck.beside, 'the clock stacks under the place').toBe(false);
    expect(deck.underToolbar, 'the standings stay clear of the toolbar').toBe(false);
    expect(deck.crowded, 'the mode row runs between the standings and the map').toEqual([]);
    expect(deck.cut, 'no name in the standings is cut').toEqual([]);
    expect(deck.spilled, 'course progress and clock keep their end padding').toEqual([]);
    if (touch && width >= 360 && width <= 480 && height >= 800 && deck.left.shelf) {
      expect(deck.left.shelf.alpha, 'portrait progress shares the translucent left face').toBeLessThanOrEqual(.70);
    }
    if (deck.driver) expect(deck.driver, 'the driver row carries the rank plate amber').toContain('rgb(255, 181, 71)');
    expectHudBlocksApart(await readHudBoxes(page), width, height);

    // A phone gives the brand's corner to the rank while driving; Pause brings the brand, the way home, back.
    expect(deck.brand).toBe(!phone);
    if (phone) expect(deck.rankTop).toBeLessThan(deck.barBottom);
    await page.locator('#pause-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-phase', 'paused');
    await expect(page.locator('.topbar .brand')).toBeVisible();
  });
});
