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
