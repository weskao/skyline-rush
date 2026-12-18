import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Track chooser ambient backdrop: calm motion behind the posters, never in front
// of them, never on the list itself, and off whenever the player asked for less.
const css = readFileSync(new URL('../src/track-chooser-ambient.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
const block = (source, start) => {
  const open = source.indexOf('{', source.indexOf(start));
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  return '';
};

test('the ambient stylesheet is loaded by the app', () => {
  assert.match(app, /import '\.\/track-chooser-ambient\.css';/);
});

test('the backdrop sits under every control and never takes input', () => {
  const base = block(css, '#track-chooser[open]::after {');
  assert.match(base, /z-index:\s*-2/);
  assert.match(base, /pointer-events:\s*none/);
  assert.doesNotMatch(base, /animation/, 'motion is opt-in inside the reduced-motion gate only');
});

test('drift runs only with motion allowed and full effects, and pauses while the shelf glides', () => {
  const gate = block(css, '@media (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  assert.match(gate, /body:not\(\.vfx-comfort, \[data-vfx-enabled="false"\]\) #track-chooser\[open\]::after/);
  assert.match(gate, /animation:\s*track-chooser-ambient-drift/);
  assert.match(gate, /body\[data-vfx-quality="low"\] #track-chooser\[open\]::after \{ animation: none/);
  assert.match(gate, /data-menu-leaving/);
  assert.match(gate, /data-track-gliding/);
  assert.match(gate, /animation-play-state:\s*paused/);
  const outside = css.replace(gate, '');
  assert.doesNotMatch(outside, /animation:\s*track-chooser-ambient-drift/, 'no drift outside the motion gate');
});

test('the drift is a slow, small, transform-only move', () => {
  const frames = block(css, '@keyframes track-chooser-ambient-drift');
  const properties = [...frames.matchAll(/([a-z-]+)\s*:/g)].map(match => match[1]);
  assert.deepEqual([...new Set(properties)], ['transform']);
  for (const [, x, y] of frames.matchAll(/translate3d\((-?[\d.]+)%,\s*(-?[\d.]+)%/g)) {
    assert.ok(Math.abs(Number(x)) <= 3 && Math.abs(Number(y)) <= 3, 'the drift stays within the oversized layer');
  }
  const seconds = Number(css.match(/track-chooser-ambient-drift\s+([\d.]+)s/)[1]);
  assert.ok(seconds >= 20, 'a slow cycle reads as atmosphere, not as movement to follow');
  assert.doesNotMatch(css, /filter\s*:|blur\(/, 'no per-frame blur cost on phones');
});

test('every layout has its own placement, folds stay still and forced colors hide it', () => {
  assert.match(css, /@media \(orientation: portrait\) and \(max-width: 760px\)/);
  assert.match(css, /@media \(orientation: landscape\) and \(max-height: 500px\)/);
  assert.match(css, /body\[data-fold-axis\] #track-chooser\[open\]::after \{ animation: none/);
  assert.match(block(css, '@media (forced-colors: active)'), /display:\s*none/);
});

test('every rule styles only the backdrop layer, so the track list itself never moves', () => {
  const selectors = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)]
    .map(match => match[1].trim())
    .filter(selector => !/^(from|to)$/.test(selector));
  assert.ok(selectors.length >= 6);
  for (const selector of selectors) assert.match(selector, /::after$/, selector);
});
