import assert from 'node:assert/strict';
import test from 'node:test';
import { createOpeningClock } from '../src/cinematic-opening-clock.ts';
import { openingLocation } from '../src/cinematic-locations.ts';

test('normal rendering preserves the 18 second timeline', () => {
  const clock = createOpeningClock();
  clock.start(100);
  for (let now = 100; now <= 18100; now += 16) assert.ok(Math.abs(clock.at(now) - now) < 1e-7);
  assert.equal(clock.at(18100), 18100);
});
test('a single long GPU stall cannot skip the whole Tokyo sequence', () => {
  const clock = createOpeningClock();
  clock.start(0);
  for (let now = 0; now <= 7100; now += 20) clock.at(now);
  const paused = clock.at(12400);
  assert.equal(openingLocation(paused).venue, 'tokyo');
  assert.ok(paused < 8000);
  assert.equal(clock.at(12399), paused);
  assert.equal(clock.at(NaN), paused);
});

test('the opening watchdog leaves a slow but advancing renderer time for the last shot', async () => {
  const { createOpeningWatchdog } = await import('../src/cinematic-opening-clock.ts');
  const watchdog = createOpeningWatchdog(0);
  for (let wall = 1000; wall <= 31_000; wall += 1000) {
    watchdog.advance(wall, '07-drift', wall / 32_000);
    assert.ok(watchdog.remaining(wall) > 0);
  }
  assert.ok(watchdog.remaining(35_000) > 0);
  assert.equal(watchdog.remaining(39_000), 0, 'an 8-second presentation stall releases control');
});

test('the opening watchdog releases control when the renderer never starts or keeps crawling', async () => {
  const { createOpeningWatchdog } = await import('../src/cinematic-opening-clock.ts');
  const neverStarted = createOpeningWatchdog(400);
  assert.equal(neverStarted.remaining(8400), 0);
  const crawling = createOpeningWatchdog(0);
  crawling.advance(40_000, '08-nitro', .1);
  assert.equal(crawling.remaining(42_000), 0, 'slow progress cannot indefinitely block the menu');
});
