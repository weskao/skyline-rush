import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CONFETTI_CONFIG, confettiBudget, confettiPixelRatio, createConfettiState, stepConfetti,
} from '../src/victory-confetti.ts';

// Deterministic random source so every run spawns the same pieces.
const seeded = (seed = 7) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const FRAME_MS = 1000 / 60;
const run = (state, ms, random) => {
  let running = true;
  for (let t = 0; t < ms && running; t += FRAME_MS) running = stepConfetti(state, FRAME_MS, random);
  return running;
};

test('confetti config is one frozen, sane tuning object', () => {
  assert.ok(Object.isFrozen(CONFETTI_CONFIG));
  for (const value of Object.values(CONFETTI_CONFIG)) if (typeof value === 'object') assert.ok(Object.isFrozen(value));
  const { count, durationMs, fadeOutMs, gravity, maxPixelRatio, colors, sizePx, spinRadPerSec, terminalVelocity } = CONFETTI_CONFIG;
  assert.ok(count > 0 && count <= 200, 'a capped particle budget');
  assert.ok(durationMs >= 4000 && durationMs <= 6000, 'rains for a while, not forever');
  assert.ok(fadeOutMs > 0 && fadeOutMs <= 2000);
  assert.ok(gravity > 0);
  assert.ok(maxPixelRatio >= 1 && maxPixelRatio <= 2);
  assert.ok(colors.length >= 3 && colors.every(color => /^#[0-9a-f]{6}$/i.test(color)));
  for (const [min, max] of [sizePx, spinRadPerSec, terminalVelocity]) assert.ok(min <= max);
});

test('calm motion (reduced motion, Comfort, VFX Off) runs nothing; Low quality runs far fewer pieces', () => {
  assert.equal(confettiBudget(true, 'high'), 0);
  assert.equal(confettiBudget(true, 'low'), 0);
  assert.equal(confettiBudget(false, 'high'), CONFETTI_CONFIG.count);
  assert.equal(confettiBudget(false, 'medium'), CONFETTI_CONFIG.count);
  const low = confettiBudget(false, 'low');
  assert.ok(low > 0 && low <= CONFETTI_CONFIG.count / 2, `low quality budget ${low}`);
  const idle = createConfettiState(0, seeded());
  assert.equal(stepConfetti(idle, FRAME_MS, seeded()), false, 'a zero budget is finished at once');
  assert.equal(idle.particles.length, 0);
});

test('the canvas resolution never exceeds the device pixel ratio cap', () => {
  assert.equal(confettiPixelRatio(3), CONFETTI_CONFIG.maxPixelRatio);
  assert.equal(confettiPixelRatio(1.5), Math.min(1.5, CONFETTI_CONFIG.maxPixelRatio));
  assert.equal(confettiPixelRatio(0), 1);
  assert.equal(confettiPixelRatio(Number.NaN), 1);
});

test('pieces spawn above the top edge and fall', () => {
  const random = seeded();
  const state = createConfettiState(CONFETTI_CONFIG.count, random);
  assert.ok(state.particles.length > 0, 'an opening burst so the first frame is not empty');
  assert.ok(state.particles.every(piece => piece.y < 0), 'every piece starts above the viewport');
  const before = new Map(state.particles.map(piece => [piece, piece.y]));
  run(state, 500, random);
  for (const [piece, y] of before) if (state.particles.includes(piece)) assert.ok(piece.y > y, 'pieces fall down the screen');
  const seen = new Set(state.particles);
  for (let t = 0; t < 2000; t += FRAME_MS) {
    stepConfetti(state, FRAME_MS, random);
    for (const piece of state.particles) if (!seen.has(piece)) {
      seen.add(piece);
      assert.ok(piece.y < 0.02, 'a new piece enters from the top edge');
    }
    assert.ok(state.particles.length <= CONFETTI_CONFIG.count, 'never more pieces than the budget');
  }
});

test('spawning stops after the rain window and the effect finishes once every piece is gone', () => {
  const random = seeded(11);
  const state = createConfettiState(CONFETTI_CONFIG.count, random);
  assert.equal(run(state, CONFETTI_CONFIG.durationMs, random), true, 'still raining during the window');
  let alive = state.particles.length;
  assert.ok(alive > 0);
  let running = true, elapsed = 0;
  while (running && elapsed < 20000) {
    running = stepConfetti(state, FRAME_MS, random);
    elapsed += FRAME_MS;
    assert.ok(state.particles.length <= alive, 'no new pieces after the window');
    alive = state.particles.length;
  }
  assert.equal(running, false);
  assert.ok(elapsed <= CONFETTI_CONFIG.fadeOutMs + FRAME_MS * 2, `finished ${Math.round(elapsed)} ms after the window`);
  assert.equal(state.particles.length, 0);
  assert.equal(stepConfetti(state, FRAME_MS, random), false, 'stays finished');
});

test('the fade-out lowers opacity only after the rain window', () => {
  const random = seeded(3);
  const state = createConfettiState(CONFETTI_CONFIG.count, random);
  run(state, CONFETTI_CONFIG.durationMs - 100, random);
  assert.equal(state.alpha, 1);
  run(state, 100 + CONFETTI_CONFIG.fadeOutMs / 2, random);
  assert.ok(state.alpha > 0 && state.alpha < 1);
});

test('only a real 1st-place result starts the confetti, and leaving the results stops it', () => {
  const screen = readFileSync(new URL('../src/result-screen.ts', import.meta.url), 'utf8');
  assert.match(screen, /from '\.\/victory-confetti\.ts'/);
  assert.match(screen, /const victory = \(\) => title\?\.getAttribute\('data-outcome'\) === 'victory'/);
  assert.match(screen, /if \(victory\(\)\) confetti\.start\(\)/);
  assert.match(screen, /active: \(\) => document\.body\.dataset\.phase === 'finished' && !overlay\.hidden && victory\(\)/);
  const layer = readFileSync(new URL('../src/victory-confetti.ts', import.meta.url), 'utf8');
  assert.match(layer, /if \(document\.hidden \|\| !active\(\) \|\| budget\(\) === 0\) return stop\(\)/, 'every frame re-checks the results and motion settings');
  assert.match(layer, /pointerEvents = 'none'/);
  assert.match(layer, /setAttribute\('aria-hidden', 'true'\)/);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /setupOverlayActions\(\{ calm: calmMotion, quality: \(\) => vfx\.settings\(\)\.quality \}\)/);
});
