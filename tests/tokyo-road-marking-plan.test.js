import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { TOKYO_MARKING_CELLS, tokyoRoadMarkingPlan } from '../src/tokyo-road-marking-plan.ts';
import { createTokyoRoadMarkingMaterial, tokyoRoadMarkingMesh } from '../src/tokyo-road-markings.ts';
import { TOKYO_ROAD_ATLASES } from '../src/tokyo-road-atlases.ts';
import { TOKYO_CROSSING, TOKYO_SIDE_STREETS } from '../src/tokyo-layout.ts';
import { TOKYO_SHORTCUTS } from '../src/tokyo-shortcuts.ts';

function plan(start = 0, end = 10_400, sideStreetsPaved = true, shortcutsActive = true) {
  return tokyoRoadMarkingPlan(start, end, sideStreetsPaved, shortcutsActive);
}

test('real crossing and side-street approaches get distinct marks on their own pavement', () => {
  const paint = plan();
  const crossing = paint.filter(mark => mark.at > TOKYO_CROSSING - 70 && mark.at < TOKYO_CROSSING - 18 && mark.area === 'road');
  const diamonds = crossing.filter(mark => mark.cell === 'diamond');
  assert.equal(diamonds.length, 2, 'a pair of warning diamonds precedes the existing zebra');
  assert.ok(crossing.some(mark => mark.cell === 'solid' && mark.width > 15), 'the stop line precedes the zebra');
  assert.ok(crossing.some(mark => mark.cell === 'straight'));
  const stops = paint.filter(mark => mark.cell === 'stop');
  assert.equal(stops.length, TOKYO_SIDE_STREETS.length);
  for (const street of TOKYO_SIDE_STREETS) {
    const stop = stops.find(mark => mark.at > street.from && mark.at < street.to);
    assert.ok(stop && stop.area === 'side-street' && Math.sign(stop.lateral) === street.side);
    assert.ok(Math.abs(stop.lateral) > 16, '止まれ is beyond the main-road kerb');
    assert.equal(stop.yaw, street.side * Math.PI / 2, 'read the stencil driving toward the main road');
    assert.ok(paint.some(mark => mark.cell === 'solid' && mark.area === 'side-street' && mark.at === stop.at
      && Math.abs(mark.lateral) < Math.abs(stop.lateral)));
  }
  const turns = paint.filter(mark => mark.cell === 'turnLeft' || mark.cell === 'turnRight');
  assert.equal(turns.length, TOKYO_SIDE_STREETS.length);
  assert.ok(turns.every(mark => mark.area === 'side-street' && mark.cell === (mark.lateral < 0 ? 'turnLeft' : 'turnRight')));
  assert.ok(plan(0, 840, false).some(mark => mark.cell === 'diamond'), 'crossing cues survive the fallback tier');
  assert.ok(!plan(0, 840, false).some(mark => mark.area === 'side-street'), 'paint needs the authored side-street surface');
});

test('decorative guidance stays in its proper district and out of Hyperdrive, apart from shared lane lines', () => {
  const paint = plan();
  for (const cell of ['slow', 'speed30', 'speed40', 'bike', 'bikeChevron', 'busOnly', 'busPriority', 'keepClear', 'hatch', 'merge']) {
    assert.ok(paint.some(mark => mark.cell === cell), cell);
  }
  for (const mark of paint) {
    const reach = (Math.abs(mark.length * Math.cos(mark.yaw)) + Math.abs(mark.width * Math.sin(mark.yaw))) / 2;
    assert.ok([[5450, 6090], [8220, 8900]].every(([from, to]) => mark.at + reach <= from || mark.at - reach >= to));
    if (mark.cell === 'busOnly' || mark.cell === 'busPriority') {
      assert.equal(mark.area, 'shoulder');
      assert.ok(mark.lateral - mark.width / 2 >= -15 && mark.lateral + mark.width / 2 < -11.8);
    }
    if (mark.cell === 'bike' || mark.cell === 'bikeChevron') assert.ok(mark.lateral < -9);
  }
  assert.ok(paint.some(mark => mark.cell === 'hatch' && mark.at > TOKYO_SHORTCUTS[1].from && mark.at < TOKYO_SHORTCUTS[1].to));
  assert.ok(!plan(0, 10_400, true, false).some(mark => mark.cell === 'hatch' || mark.cell === 'merge'));
});

test('every direction arrow is centred in its own painted traffic lane across the entire Tokyo route', () => {
  const arrows = plan().filter(mark => ['straight', 'merge', 'turnLeft', 'turnRight'].includes(mark.cell));
  assert.equal(arrows.length, 34);
  const main = arrows.filter(mark => mark.area === 'road');
  const centres = [-8.475, -2.7, 2.7, 8.475]; // Midpoints between the rendered lane and edge lines.
  assert.equal(main.length, 24);
  for (const mark of main) {
    assert.ok(centres.some(centre => Math.abs(mark.lateral - centre) < 1e-6),
      `${mark.cell} at ${mark.at} is not centred in a main-road lane: ${mark.lateral}`);
  }
  const lanesAt = at => main.filter(mark => mark.at === at && mark.cell === 'straight' && mark.yaw === 0).map(mark => Number(mark.lateral.toFixed(3))).sort((a,b) => a-b);
  assert.deepEqual(lanesAt(TOKYO_CROSSING - 28), centres, 'all four one-way lanes at the crossing');
  for (const branch of TOKYO_SHORTCUTS) {
    for (const at of [branch.from - 57, branch.from + 38]) {
      assert.deepEqual(lanesAt(at), centres.slice(1), 'through lanes only; leftmost lane may take the shortcut');
    }
    assert.deepEqual(lanesAt(branch.to + 23), centres, 'all lanes resume straight after the rejoin');
    const ramp = arrows.filter(mark => mark.branch === branch);
    assert.equal(ramp.length, 4);
    for (const cell of ['straight', 'merge']) {
      const pair = ramp.filter(mark => mark.cell === cell);
      assert.deepEqual(pair.map(mark => mark.lateral).sort((a,b) => a-b), [-2.045, 2.045]);
      assert.equal(pair[0].at, pair[1].at);
      assert.equal(pair[0].yaw, pair[1].yaw);
    }
    for (const mark of ramp) {
      // Both lanes are bounded by the centre stripe and their respective white edge.
      assert.ok(Math.abs(Math.abs(mark.lateral) - 2.045) < 1e-6);
      assert.ok(Math.abs(mark.lateral) - mark.width / 2 > .085, 'full stencil clears the centre stripe');
      assert.ok(Math.abs(mark.lateral) + mark.width / 2 < 4.01, 'full stencil clears the edge stripe');
    }
  }
  for (const mark of arrows.filter(mark => mark.area === 'side-street')) {
    const street = TOKYO_SIDE_STREETS.find(street => street.from <= mark.at && mark.at <= street.to);
    const centre = (street.from + street.to) / 2;
    assert.ok((mark.at - centre) * street.side < 0, 'approaching traffic stays on its left');
    assert.ok(Math.abs(mark.at - centre) > mark.width / 2, 'side-street arrow clears the centre');
    assert.ok(mark.at - mark.width / 2 > street.from && mark.at + mark.width / 2 < street.to);
  }
});

test('all marks stream once, including across arbitrary chunk boundaries', () => {
  const paint = plan();
  assert.ok(paint.length > 0);
  const chunks = Array.from({ length: 104 }, (_, i) => plan(i * 100, (i + 1) * 100)).flat();
  const key = mark => `${mark.cell}@${mark.at}/${mark.lateral}`;
  assert.deepEqual(chunks.map(key).sort(), paint.map(key).sort());
  assert.equal(new Set(chunks.map(key)).size, paint.length);
});

test('the shared paint atlas is a small alpha texture and matches the geometry cell order', t => {
  const svg = readFileSync(new URL('../assets-src/tokyo-road-decals/markings.svg', import.meta.url), 'utf8');
  assert.deepEqual([...svg.matchAll(/id="([^"]+)"/g)].slice(2).map(match => match[1]), TOKYO_MARKING_CELLS);
  const atlas = readFileSync(new URL(`../public/${TOKYO_ROAD_ATLASES.paint.url}`, import.meta.url));
  assert.equal(atlas.toString('ascii', 8, 16), 'WEBPVP8L', 'lossless WebP');
  const bits = atlas.readUInt32LE(21);
  assert.deepEqual([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1, (bits >> 28) & 1], [512, 640, 1]);
  assert.ok(atlas.length < 20_000);
  const material = createTokyoRoadMarkingMaterial();
  const left = tokyoRoadMarkingMesh(material, 634, 635), right = tokyoRoadMarkingMesh(material, 785, 786);
  t.after(() => { left.geometry.dispose(); right.geometry.dispose(); material.dispose(); });
  assert.equal(left.material, right.material);
  assert.equal(left.geometry.groups.length, 0, 'one indexed draw for the chunk');
  const l = left.geometry.attributes.uv, r = right.geometry.attributes.uv;
  assert.equal(l.getX(l.count - 2), r.getX(r.count - 1), 'right turn mirrors the shared left cell');
  assert.equal(l.getY(l.count - 2), r.getY(r.count - 1));
  assert.notEqual(l.getX(l.count - 2), r.getX(r.count - 2));
});
