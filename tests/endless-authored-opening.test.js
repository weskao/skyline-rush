import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace } from '../src/game.js';
import { COURSE_RUNTIMES } from '../src/course-runtimes.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';
import { hasStreamingRouteMap } from '../src/route-map.ts';
import { ENDLESS_OPENING_METRES, endlessGraphRoad, useEndlessOpeningScenery } from '../src/endless-opening.ts';

test('Endless gets the same safe opening cues as Classic but Elimination keeps the original bare generator', () => {
  for (const id of ['neon', 'aurora', 'tokyo', 'canyon']) {
    const classic = createRace(id);
    const endless = createRace(id, { mode: 'endless' }), elimination = createRace(id, { mode: 'elimination' });
    assert.equal(elimination.sections.length, 0, id);
    const lowered = (d, altitude, limit) => endless.sections.some(s => s.type === 'tunnel' && d >= s.from && d < s.to) ? Math.min(limit, altitude) : altitude;
    assert.deepEqual(endless.rings, elimination.rings.map(ring => ({ ...ring, altitude: lowered(ring.distance, ring.altitude, 1.5) })), id + ': seeded rings only lower under a Classic tunnel');
    assert.deepEqual(endless.pickups, elimination.pickups.map(pickup => ({ ...pickup, altitude: lowered(pickup.distance, pickup.altitude, 0) })), id + ': seeded pickups only lower under a Classic tunnel');
    for (const section of endless.sections) {
      assert.ok(classic.sections.some(s => JSON.stringify(s) === JSON.stringify(section)), id);
      assert.ok(section.to <= ENDLESS_OPENING_METRES, id);
      assert.ok(!['gap','launch','shortcut'].includes(section.type), id);
    }
    if (id === 'neon') assert.ok(endless.sections.some(s => s.type === 'tunnel'));
    endless.phase = 'racing';
    Object.assign(endless.player, { distance: 85_000, speed: 70, cooldown: 2 });
    stepRace(endless, { throttle: true }, 1 / 60);
    assert.ok(endless.player.distance > 85_000 && endless.phase === 'racing', id);
  }
  assert.equal(useEndlessOpeningScenery(true, 1_499), true);
  assert.equal(useEndlessOpeningScenery(true, 1_500), false);
  assert.equal(useEndlessOpeningScenery(false, 499), false);
});

test('grounded graph openings follow their authored centerline and lead into continuous highway', () => {
  for (const id of Object.keys(COURSE_RUNTIMES)) {
    const spec = COURSE_RUNTIMES[id].spec, graph = spec.graph;
    const edge = graph.groundRoute[0], road = endlessGraphRoad(id);
    assert.ok(road);
    assert.equal(hasStreamingRouteMap(id, 'endless'), true);
    assert.equal(hasStreamingRouteMap(id, 'elimination'), false);
    assert.equal(endlessGraphRoad(id), road, 'no per-frame adapter allocation');
    for (const d of [0, 20, 120]) {
      const f = sampleRoute(graph, edge, d);
      assert.deepEqual(road.point(d), [f.point[0], f.point[2]], id);
      assert.equal(road.elevation(d), f.point[1], id);
    }
    for (let d = 100; d < 2500; d += .5) {
      const a = road.point(d), b = road.point(d+.5);
      assert.ok(Math.hypot(b[0]-a[0], b[1]-a[1], road.elevation(d+.5)-road.elevation(d)) < .65, `${id} seam at ${d}`);
    }
    const seam = Math.min(ENDLESS_OPENING_METRES, routeLength(graph, edge) - 12, (spec.noRoad[edge]?.[0]?.[0] ?? Infinity) - 12);
    assert.ok(Math.cos(road.heading(seam - .01) - road.heading(seam + .01)) > .999, id + ': heading has no seam');
    assert.ok(Math.abs(road.pitch(seam - .01) - road.pitch(seam + .01)) < .02, id + ': pitch has no seam');
    assert.ok(Math.hypot(...road.point(85_000)) > 80_000, id);
  }
  assert.equal(endlessGraphRoad('coast'), undefined);
});
