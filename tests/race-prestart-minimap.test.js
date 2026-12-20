import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isRacePrestart, publishRacePrestart } from '../src/race-prestart.ts';

// Owner request (2026-12-20): hide the live course minimap on every device until GO.
const body = () => {
  const attrs = new Set();
  return {
    hasAttribute: name => attrs.has(name),
    toggleAttribute: (name, force) => { if (force) attrs.add(name); else attrs.delete(name); return force; },
  };
};

test('only the countdown, or a pause entered from it, counts as before the start', () => {
  assert.equal(isRacePrestart('ready', false), false);
  assert.equal(isRacePrestart('countdown', false), true);
  assert.equal(isRacePrestart('racing', true), false);
  assert.equal(isRacePrestart('finished', true), false);
  assert.equal(isRacePrestart('paused', true), true);
  assert.equal(isRacePrestart('paused', false), false);
});

test('body attribute follows ready, countdown, pause, GO and a mid-race pause', () => {
  const el = body();
  const steps = [['ready', false], ['countdown', true], ['paused', true], ['countdown', true],
    ['racing', false], ['paused', false], ['racing', false], ['finished', false], ['ready', false],
    ['racing', false]]; // modes that skip the countdown show the map from the first racing frame
  for (const [phase, hidden] of steps) {
    publishRacePrestart(phase, el);
    assert.equal(el.hasAttribute('data-race-prestart'), hidden, phase);
  }
});

test('race phase publisher drives the pre-start flag', () => {
  const source = readFileSync(new URL('../src/race-lobby-ui.ts', import.meta.url), 'utf8');
  assert.match(source, /document\.body\.dataset\.phase = phase;\n\s*publishRacePrestart\(phase\);/);
});

test('stylesheet hides the live map before GO without removing its layout box', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const rule = css.match(/body\[data-race-prestart\] #race-route-map \{([^}]*)\}/);
  assert.ok(rule, 'missing pre-start minimap rule');
  assert.match(rule[1], /visibility:\s*hidden/);
  assert.doesNotMatch(rule[1], /display:\s*none/, 'display:none would shift HUD blocks at GO');
  assert.match(css, /prefers-reduced-motion: reduce\) \{ #race-route-map \{ transition: none; \} \}/);
});
