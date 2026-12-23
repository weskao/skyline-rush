import assert from 'node:assert/strict';
import test from 'node:test';
import { stepRace } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { trackFrame } from '../src/track-paths.ts';

// A branch car keeps the main road's odometer but drives up to 160 m beside it. Until 2026-12-23 the main road's bridge
// rows stopped it in mid-air there, and the seven decks drawn over the branches were not solid.
const drawn = tokyoRailBridges().filter(row => row.solid);
/** Every drawn deck the branch passes under at this station: how far below the wheels' limit and the top it is. */
function decksAt(branch, station) {
  const car = tokyoShortcutFrame(branch, station).point;
  return drawn.flatMap(row => {
    const { point, forward, right } = trackFrame('tokyo', row.at), dx = car.x - point.x, dz = car.z - point.z, level = Math.hypot(forward[0], forward[2]);
    const along = (dx * forward[0] + dz * forward[2]) / level, lateral = dx * right[0] + dz * right[2];
    if (along < row.from - row.at || along > row.to - row.at || lateral < row.lo || lateral > row.hi) return [];
    return [{ row, under: point.y + row.under - 1.2 - car.y, top: point.y + row.height - car.y }];
  });
}
function branchRace(branch, station, altitude) {
  const race = createRace('tokyo', { mode: 'classic' });
  race.phase = 'racing';
  Object.assign(race, { rivals: [], traffic: [], rings: [], pickups: [], hazards: [] });
  Object.assign(race.player, { distance: station, x: 0, speed: 60, altitude, verticalSpeed: 0, tokyoShortcut: branch.id });
  return race;
}
for (const branch of TOKYO_SHORTCUTS) {
  const crossings = [];
  for (let s = branch.from; s < branch.to; s += .5) for (const deck of decksAt(branch, s)) {
    const last = crossings.find(c => c.row === deck.row);
    if (last) { last.to = s; last.under = Math.min(last.under, deck.under); last.top = Math.max(last.top, deck.top); } else crossings.push({ ...deck, from: s, to: s });
  }
  test(`branch ${branch.id}: a flying car is stopped only by a deck drawn over the branch`, () => {
    assert.ok(crossings.length >= 2);
    const race = branchRace(branch, branch.from + 10, 8), car = race.player, stops = [];
    for (let i = 0; i < 60 * 40 && car.tokyoShortcut; i++) {
      Object.assign(car, { altitude: 8, verticalSpeed: 0, x: 0, speed: 60 });
      const before = car.distance;
      stepRace(race, { throttle: true }, 1 / 60);
      if (car.tokyoShortcut && car.distance - before < .2) { stops.push(car.distance); car.distance += 25; }
    }
    const walls = crossings.filter(c => c.under < 8 && c.top + .3 > 8);
    assert.equal(stops.length, walls.length, `stopped at ${stops.map(s => s.toFixed(0))}, drawn walls at ${walls.map(c => c.from.toFixed(0))}`);
    stops.forEach((at, i) => assert.ok(at < walls[i].from + 1 && at > walls[i].from - 12, `stopped at ${at}, the deck starts at ${walls[i].from}`));
  });
  test(`branch ${branch.id}: a car passes under each drawn deck, never into it, and can rest on it`, () => {
    for (const c of crossings) {
      const race = branchRace(branch, c.from - 20, Math.max(.2, c.under - .4)), car = race.player;
      while (car.tokyoShortcut && car.distance < c.to + 5) {
        const before = car.distance, inside = before > c.from; // climb once the nose is under the deck
        Object.assign(car, { x: 0, speed: 60, verticalSpeed: inside ? 4 : 0 }, inside ? {} : { altitude: Math.max(.2, c.under - .4) });
        stepRace(race, { throttle: true, fly: true }, 1 / 60);
        if (car.tokyoShortcut) assert.ok(car.distance > before + .2, `held under the deck at ${car.distance}`);
        for (const deck of car.tokyoShortcut ? decksAt(branch, car.distance) : []) if (deck.row === c.row) assert.ok(car.altitude <= deck.under + .02, `${car.altitude} m, room ${deck.under}`);
      }
      if (c.to > branch.to - 5) continue;
      const over = branchRace(branch, (c.from + c.to) / 2 - 1, c.top + .05), top = over.player;
      top.speed = 0; top.verticalSpeed = -1;
      for (let i = 0; i < 40; i++) stepRace(over, {}, 1 / 60);
      assert.ok(top.altitude >= c.top - .3 && top.altitude <= c.top + .3, `rests at ${top.altitude}, deck ${c.top}`);
    }
  });
}
test('the main road still meets its own bridges only', () => {
  const race = createRace('tokyo', { mode: 'classic' });
  assert.equal(race.roofs.filter(r => !r.branch).length, drawn.length);
});
