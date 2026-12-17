import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Wes, 2026-12-16: the Results Retry plate had a stray line above it, its secondary buttons
// were small boxes with uneven spacing, and the rank / time / best strip was a bordered box
// with dividers. Results now follow the Home Start dock and a racing-game timing strip.
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const app = read('src/App.vue');
const overlay = read('src/RaceOverlay.vue');
const dialog = read('src/dialog-surface.css');
const surfaces = read('src/motorsport-surfaces.css');
const fullscreen = read('src/result-fullscreen.css');
const dock = read('src/result-action-dock.css');
const strip = read('src/result-scoreboard.css');

const block = (css, marker) => {
  const at = css.indexOf(marker);
  assert.notEqual(at, -1, `missing ${marker}`);
  const open = css.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  return css.slice(at);
};
const px = (css, property) => Number(css.match(new RegExp(`${property}:\\s*(?:clamp\\()?(\\d+)px`))?.[1] ?? NaN);

test('the Results dock and strip load after the shared Start paint', () => {
  const order = ['race-action-surfaces.css', 'result-action-dock.css', 'result-scoreboard.css'].map(name => app.indexOf(`import './${name}';`));
  assert.ok(order.every(at => at > 0), 'each stylesheet is imported by App.vue');
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test('no rectangular highlight is painted over the clipped launch plates', () => {
  // The Start paint clips its plate with pseudo-elements; a box-shadow on the button box
  // itself draws a straight line across the top of the plate.
  const warm = dialog.slice(dialog.lastIndexOf('\n', dialog.indexOf('inset 0 1px #fff3d480')) - 400, dialog.indexOf('inset 0 1px #fff3d480'));
  assert.match(warm, /\.overlay-buttons :is\(\.primary-button, \[data-primary-action\]\):not\(:disabled, #again-button, #next-button\)/);
});

test('Retry spans the dock like Home Start, with the secondary links sharing one even row', () => {
  const scope = 'body[data-phase="finished"]:not([data-tutorial]) #race-overlay.race-overlay:not([data-action-rail]) .overlay-buttons:has(> #again-button[data-primary-action])';
  const buttons = block(dock, `${scope} {`);
  assert.match(buttons, /display:\s*grid/);
  assert.match(buttons, /grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(buttons, /gap:\s*var\(--result-dock-gap\)/);
  assert.match(buttons, /--result-dock-gap:\s*clamp\(8px,/);
  assert.match(buttons, /inline-size:\s*min\(100%, \d+px\)/);
  assert.match(buttons, /margin-inline:\s*auto/);

  const retry = block(dock, `${scope} > #again-button[data-primary-action] {`);
  assert.match(retry, /grid-column:\s*1 \/ -1/);
  assert.match(retry, /inline-size:\s*100%/);
  assert.ok(px(retry, 'min-block-size') >= 48, 'Retry is at least as tall as the phone Start plate');
  assert.match(retry, /--start-arrow:\s*clamp\(/);

  const links = block(dock, `${scope} > #result-links {`);
  assert.match(links, /display:\s*grid/);
  assert.match(links, /grid-auto-flow:\s*column/);
  assert.match(links, /grid-auto-columns:\s*minmax\(0, 1fr\)/);
  assert.match(links, /gap:\s*inherit/);

  const link = block(dock, `${scope} > #result-links > .text-button {`);
  assert.ok(px(link, 'min-block-size') >= 44, 'secondary links keep a 44px touch target');
  assert.match(link, /inline-size:\s*100%/);
  assert.match(link, /margin:\s*0/);
});

test('the timing strip has no outline, dividers or boxed rank cell', () => {
  const finishedStats = block(surfaces, 'body[data-phase="finished"]:not([data-tutorial]) .race-overlay .result-stats {');
  assert.doesNotMatch(finishedStats, /inset 0 1px/);
  assert.doesNotMatch(surfaces, /#result-stats > div \{[^}]*border-inline-end:\s*1px/);
  assert.doesNotMatch(block(surfaces, 'body[data-phase="finished"]:not([data-tutorial]) #result-stats > div.result-placement {'), /border-block-start/);
  assert.doesNotMatch(fullscreen, /box-shadow:\s*inset 0 1px var\(--result-rank-rim\)/);
  assert.doesNotMatch(overlay, /border-block-start:\s*1px solid var\(--motorsport-edge\)/);
});

test('rank, time and best read as three evenly padded columns of one strip', () => {
  const scope = 'body[data-phase="finished"]:not([data-tutorial], [data-race-mode="circuit"]) #race-overlay.race-overlay:not([data-action-rail]) .overlay-content #result-stats.result-stats:not([hidden]):has(> :nth-child(3))';
  const stats = block(strip, `${scope} {`);
  assert.match(stats, /display:\s*grid/);
  assert.match(stats, /grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(stats, /padding-block:\s*clamp\(/);
  assert.match(stats, /padding-inline:\s*clamp\(/);
  assert.match(stats, /column-gap:\s*clamp\(/);
  assert.match(stats, /border:\s*0/);
  assert.match(stats, /box-shadow:\s*none/);
  const cell = block(strip, `${scope} > div {`);
  assert.match(cell, /border:\s*0/);
  assert.match(cell, /box-shadow:\s*none/);
  assert.match(cell, /padding:\s*0/);
  assert.match(cell, /align-items:\s*center/);
  assert.match(block(strip, `${scope} > div > span {`), /letter-spacing:/);
  assert.match(block(strip, `${scope} > .result-placement {`), /grid-column:\s*1 \/ -1/);
});

test('the wide-desktop victory podium and Circuit splits keep their own layouts', () => {
  // The victory podium rules name #overlay-title too, so they outrank the strip; Circuit
  // and the wide action rail are excluded by the strip's own scope.
  assert.match(strip, /:not\(\[data-tutorial\], \[data-race-mode="circuit"\]\)/);
  assert.match(strip, /#race-overlay\.race-overlay:not\(\[data-action-rail\]\)/);
  assert.doesNotMatch(strip, /#overlay-title/);
});
