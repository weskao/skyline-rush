import { expect } from './test.js';

// The live map sits in the top-right corner (race-map-corner-browser.spec.js); it must stay clear of every HUD block and
// thumb cluster for every touch size, steering mode and hand (a fixed offset once overlapped the Large throttle/BOOST by 6-13px).
export const RACE_MAP_SIZES = [[375, 667], [360, 640], [320, 568], [844, 390], [874, 339], [812, 375], [932, 430]];
export const CONTROL_COMBOS = ['S', 'M', 'L'].flatMap(size => ['slide', 'buttons'].flatMap(mode => ['left', 'right'].map(hand => ({ size, mode, hand, version: 1 }))));
// Phones shorter than 380 px sit beside a home-indicator inset.
export const mapInsets = height => (height < 380 ? { left: 62, right: 62, top: 0, bottom: 21 } : null);

const OTHERS = ['.position-stat', '.leaderboard', '.race-progress', '.mode-indicator', '.speedometer', '.flight-telemetry', '.aero-tools',
  '#controls-button', '#pause-button', ...['left', 'right', 'brake', 'fly', 'boost', 'nitro', 'throttle'].map(action => `[data-control="${action}"]`)];

// Reload with the combo stored and skip only the film. The ordinary countdown already lays out the HUD;
// wait for the map itself before checking collision geometry, not a phase also used before the film ends.
export async function startControlCombo(page, combo) {
  await page.evaluate(value => {
    localStorage.setItem('skyline-rush-controls', value);
    localStorage.setItem('skyline-rush-skip-race-prelude-v1', '1');
  }, JSON.stringify(combo));
  await page.reload();
  await page.locator('#start-button').click();
  await expect(page.locator('.race-route-map')).toBeVisible();
}

export const readMapLayout = page => page.evaluate(selectors => {
  const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; };
  const map = document.querySelector('.race-route-map');
  const [steer, brake] = ['.touch-steer', '[data-control="brake"]'].map(selector => document.querySelector(selector));
  return { map: map.checkVisibility({ visibilityProperty: true }) ? box(map) : null, events: getComputedStyle(map).pointerEvents,
    steer: steer.checkVisibility({ visibilityProperty: true }) ? box(steer) : null, brake: brake.checkVisibility({ visibilityProperty: true }) ? box(brake) : null,
    others: selectors.flatMap(selector => [...document.querySelectorAll(selector)].filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => [selector, box(el)])) };
}, OTHERS);

const touching = (a, b) => a.x + a.width > b.x + 0.5 && b.x + b.width > a.x + 0.5 && a.y + a.height > b.y + 0.5 && b.y + b.height > a.y + 0.5;

export function mapHits(result, combo, width, height) {
  const tag = `${combo.size}/${combo.mode}/${combo.hand} ${width}x${height}`;
  const hits = [];
  if (!result.map) return [`${tag}: map hidden`];
  if (result.events !== 'none') hits.push(`${tag}: map takes pointer events`);
  // BRAKE belongs to the opposite thumb (.claude/rules/touch-input.md): wholly across the steering cluster for either hand.
  if (result.brake) {
    const [s, b] = [result.steer, result.brake];
    const across = combo.hand === 'left' ? b.x - (s.x + s.width) : s.x - (b.x + b.width);
    if (across < -0.5) hits.push(`${tag}: brake overlaps the steering side by ${Math.round(-across)}px`);
  }
  const m = result.map;
  if (m.x < 0 || m.y < 0 || m.x + m.width > width + 0.5 || m.y + m.height > height + 0.5) hits.push(`${tag}: map off screen`);
  for (const [name, b] of result.others) {
    if (touching(m, b)) hits.push(`${tag}: map × ${name} ${Math.round(Math.min(m.x + m.width - b.x, b.x + b.width - m.x))}px`);
  }
  // The dial and the charge share the map's lanes: moving one out of the map must not put it on the rank or under a thumb.
  for (const [name, gauge] of result.others.filter(([selector]) => selector === '.speedometer' || selector === '.flight-telemetry')) {
    for (const [other, b] of result.others) {
      if (other !== name && (other === '.position-stat' || other.startsWith('[data-control')) && touching(gauge, b)) hits.push(`${tag}: ${name} × ${other}`);
    }
  }
  return hits;
}
