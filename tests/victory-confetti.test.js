import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CONFETTI_CONFIG, confettiBudget, confettiPixelRatio, createConfettiState, paperShades, stepConfetti,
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
  const frozen = value => value === null || typeof value !== 'object' || (Object.isFrozen(value) && Object.values(value).every(frozen));
  assert.ok(frozen(CONFETTI_CONFIG));
  const { count, durationMs, fadeOutMs, gravity, maxPixelRatio, colors, sizePx, spinRadPerSec, terminalVelocity, streamer, shapes } = CONFETTI_CONFIG;
  assert.ok(count > 0 && count <= 240, 'a capped particle budget');
  assert.ok(streamer.count > 0 && streamer.count <= 40, 'a capped streamer budget');
  assert.ok(gravity > 0);
  assert.ok(maxPixelRatio >= 1 && maxPixelRatio <= 2);
  assert.ok(colors.length >= 5 && colors.every(color => /^#[0-9a-f]{6}$/i.test(color)));
  for (const [min, max] of [sizePx, spinRadPerSec, terminalVelocity, streamer.lengthPx]) assert.ok(min <= max);
  assert.ok(streamer.lengthPx[1] >= 3 * streamer.lengthPx[0], 'streamers come short and long');
  assert.ok(Math.abs(shapes.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9);
});

test('the show plays 2.5 times as long as the original 5 s rain and 1.2 s fade', () => {
  assert.equal(CONFETTI_CONFIG.durationMs, 5000 * 2.5);
  assert.equal(CONFETTI_CONFIG.fadeOutMs, 1200 * 2.5);
});

test('calm motion (reduced motion, Comfort, VFX Off) runs nothing; Low quality runs far fewer pieces', () => {
  assert.equal(confettiBudget(true, 'high'), 0);
  assert.equal(confettiBudget(true, 'low'), 0);
  assert.equal(confettiBudget(false, 'high'), CONFETTI_CONFIG.count);
  assert.equal(confettiBudget(false, 'medium'), CONFETTI_CONFIG.count);
  const low = confettiBudget(false, 'low');
  assert.ok(low > 0 && low <= CONFETTI_CONFIG.count / 2, `low quality budget ${low}`);
  const lowState = createConfettiState(low, seeded());
  assert.ok(lowState.streamerBudget > 0 && lowState.streamerBudget < CONFETTI_CONFIG.streamer.count / 2);
  const idle = createConfettiState(0, seeded());
  assert.equal(stepConfetti(idle, FRAME_MS, seeded()), false, 'a zero budget is finished at once');
  assert.equal(idle.particles.length + idle.streamers.length, 0);
});

test('the canvas resolution never exceeds the device pixel ratio cap', () => {
  assert.equal(confettiPixelRatio(3), CONFETTI_CONFIG.maxPixelRatio);
  assert.equal(confettiPixelRatio(1.5), Math.min(1.5, CONFETTI_CONFIG.maxPixelRatio));
  assert.equal(confettiPixelRatio(0), 1);
  assert.equal(confettiPixelRatio(Number.NaN), 1);
});

test('the opening frame rains from the top while both corner cannons fire up and in', () => {
  const state = createConfettiState(CONFETTI_CONFIG.count, seeded());
  const top = state.particles.filter(piece => piece.y < 0), cannon = state.particles.filter(piece => piece.y > 1);
  assert.ok(top.length > 0 && cannon.length > 0 && top.length + cannon.length === state.particles.length);
  const left = cannon.filter(piece => piece.x < 0), right = cannon.filter(piece => piece.x > 1);
  assert.ok(left.length > 0 && right.length > 0, 'one cannon in each bottom corner');
  assert.ok(left.every(piece => piece.vx > 0 && piece.vy < 0) && right.every(piece => piece.vx < 0 && piece.vy < 0), 'fired up, towards the middle');
  assert.ok(new Set(state.particles.map(piece => piece.shape)).size === 4, 'rectangles, squares, dots and strips');
  assert.ok(state.particles.some(piece => piece.foil), 'some foil to catch the light');
  assert.ok(state.streamers.length > 0);
});

test('a cannon shot rises, slows in the air, then flutters down', () => {
  const random = seeded(5), state = createConfettiState(CONFETTI_CONFIG.count, random);
  const piece = state.particles.find(candidate => candidate.y > 1), start = piece.y;
  let highest = start;
  for (let t = 0; t < 1500; t += FRAME_MS) { stepConfetti(state, FRAME_MS, random); highest = Math.min(highest, piece.y); }
  assert.ok(start - highest > .2, `climbs well into the screen (${(start - highest).toFixed(2)} of its height)`);
  assert.ok(highest > -.1, 'but not off the top');
  assert.ok(piece.vy > 0 && piece.vy <= piece.terminal + 1e-9, 'and comes down at paper speed');
});

test('streamers keep their own lengths, short and long, while they twist and fall', () => {
  const random = seeded(9), state = createConfettiState(CONFETTI_CONFIG.count, random, { width: 390, height: 844 });
  const lengths = () => state.streamers.map(streamer => {
    let length = 0;
    for (let i = 2; i < streamer.points.length; i += 2) length += Math.hypot(streamer.points[i] - streamer.points[i - 2], streamer.points[i + 1] - streamer.points[i - 1]);
    return length;
  });
  run(state, 2000, random);
  const sizes = lengths();
  assert.ok(sizes.length > 3);
  assert.ok(Math.max(...sizes) > 2 * Math.min(...sizes), 'a mix of short and long streamers');
  for (const [i, streamer] of state.streamers.entries()) {
    assert.ok(Math.abs(sizes[i] - streamer.segment * (CONFETTI_CONFIG.streamer.segments - 1)) < 1e-6, 'the body never stretches');
  }
  const falling = state.streamers.find(streamer => streamer.vy > 0), before = falling.y;
  run(state, 500, random);
  assert.ok(falling.y > before, 'streamers drift down');
});

test('new pieces enter from the top edge or the corner cannons, and never exceed the budget', () => {
  const random = seeded();
  const state = createConfettiState(CONFETTI_CONFIG.count, random);
  const seen = new Set(state.particles);
  for (let t = 0; t < 8000; t += FRAME_MS) {
    stepConfetti(state, FRAME_MS, random);
    for (const piece of state.particles) if (!seen.has(piece)) {
      seen.add(piece);
      assert.ok(piece.y < .02 || (piece.y > 1 && (piece.x < 0 || piece.x > 1)), 'from the top edge or a bottom corner');
    }
    assert.ok(state.particles.length <= CONFETTI_CONFIG.count, 'never more pieces than the budget');
    assert.ok(state.streamers.length <= state.streamerBudget, 'never more streamers than their budget');
  }
});

test('spawning stops after the show window and the effect finishes once everything is gone', () => {
  const random = seeded(11);
  const state = createConfettiState(CONFETTI_CONFIG.count, random);
  assert.equal(run(state, CONFETTI_CONFIG.durationMs, random), true, 'still going during the window');
  let alive = state.particles.length + state.streamers.length;
  assert.ok(alive > 0);
  let running = true, elapsed = 0;
  while (running && elapsed < 30000) {
    running = stepConfetti(state, FRAME_MS, random);
    elapsed += FRAME_MS;
    assert.ok(state.particles.length + state.streamers.length <= alive, 'nothing new after the window');
    alive = state.particles.length + state.streamers.length;
  }
  assert.equal(running, false);
  assert.ok(elapsed <= CONFETTI_CONFIG.fadeOutMs + FRAME_MS * 2, `finished ${Math.round(elapsed)} ms after the window`);
  assert.equal(state.particles.length + state.streamers.length, 0);
  assert.equal(stepConfetti(state, FRAME_MS, random), false, 'stays finished');
});

test('the fade-out lowers opacity only after the show window', () => {
  const random = seeded(3);
  const state = createConfettiState(CONFETTI_CONFIG.count, random);
  run(state, CONFETTI_CONFIG.durationMs - 100, random);
  assert.equal(state.alpha, 1);
  run(state, 100 + CONFETTI_CONFIG.fadeOutMs / 2, random);
  assert.ok(state.alpha > 0 && state.alpha < 1);
});

test('paper has a darker back so a turning piece reads as a thin sheet', () => {
  assert.deepEqual(paperShades('#ffffff'), ['#ffffff', 'rgb(158, 158, 158)']);
  assert.deepEqual(paperShades('#ff8000'), ['#ff8000', 'rgb(158, 79, 0)']);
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
