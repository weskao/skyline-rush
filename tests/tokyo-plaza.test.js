import test from 'node:test';
import assert from 'node:assert/strict';
import { TOKYO_PLAZA, tokyoPlazaParts, tokyoPlazaQuads } from '../src/tokyo-plaza.ts';
import { createTokyoStreets } from '../src/tokyo-streets.ts';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { TOKYO_TOWER } from '../src/tokyo-layout.ts';
import { trackFrame } from '../src/track-paths.ts';
import { ROAD_LIMIT } from '../src/game.js';

const all = tokyoPlazaParts(0, 11_000);

test('the plaza dresses only the left side of the tower stretch', () => {
  const { wall, lit } = tokyoPlazaQuads(3900, 4140, -1);
  assert.ok(wall.positions.length > 0 && lit.positions.length > 0);
  for (const [start, end] of [[3900, 4140], [3000, 3360], [4530, 4800]]) {
    const right = tokyoPlazaQuads(start, end, 1);
    assert.equal(right.wall.positions.length + right.lit.positions.length, 0, `side +1 at ${start}`);
  }
  for (const [start, end] of [[3000, 3360], [4530, 4800]]) {
    const left = tokyoPlazaQuads(start, end, -1);
    assert.equal(left.wall.positions.length + left.lit.positions.length, 0, `outside the plaza at ${start}`);
  }
  for (const part of all) assert.ok(part.at >= TOKYO_PLAZA.from && part.at < TOKYO_PLAZA.to, `${part.kind} at ${part.at}`);
});

test('a chunk reports the same parts and quads whatever range asks for them', () => {
  assert.deepEqual(tokyoPlazaParts(3960, 4080), all.filter(part => part.at >= 3960 && part.at < 4080));
  const whole = tokyoPlazaQuads(3840, 4200, -1), split = [3840, 3960, 4080].map(start => tokyoPlazaQuads(start, start + 120, -1));
  for (const set of ['wall', 'lit']) {
    assert.deepEqual(split.flatMap(part => part[set].positions), whole[set].positions);
  }
});

test('quads are finite, four corners each, lamps under the bloom threshold', () => {
  const { wall, lit } = tokyoPlazaQuads(3840, 4200, -1);
  for (const set of [wall, lit]) {
    assert.equal(set.positions.length % 12, 0);
    assert.equal(set.positions.length, set.colors.length);
    assert.ok(set.positions.every(Number.isFinite));
  }
  assert.ok(lit.colors.every(value => value < .9), 'lamps stay under the bloom threshold');
});

test('nothing stands on the road, and nothing hides the tower base from it', () => {
  for (const part of all) {
    assert.ok(part.near >= ROAD_LIMIT + 10, `${part.kind} at ${part.at} reaches ${part.near} m`);
    assert.ok(part.top <= 1, `${part.kind} at ${part.at} is ${part.top} m tall`);
  }
  // The tower axis stays open: no wall or bollard within 6 m of it.
  for (const part of all.filter(part => part.kind !== 'paving' && part.kind !== 'pool')) {
    assert.ok(part.at + part.length <= TOKYO_TOWER.at - 6 || part.at >= TOKYO_TOWER.at + 6, `${part.kind} at ${part.at}`);
  }
});

test('every quad follows the road grade: no corner below it or more than 1 m above it', () => {
  // Per 8 m slice, so the 2 m fall of the U turn across a chunk cannot hide a floating or sunken part.
  for (let start = TOKYO_PLAZA.from; start < TOKYO_PLAZA.to; start += 8) {
    const ys = [start, start + 8].map(station => trackFrame('tokyo', station, true).point.y);
    const { wall, lit } = tokyoPlazaQuads(start, start + 8, -1);
    for (const set of [wall, lit]) {
      for (let i = 1; i < set.positions.length; i += 3) {
        const y = set.positions[i];
        assert.ok(y >= Math.min(...ys) - .2 && y <= Math.max(...ys) + 1, `corner at ${start} m, y ${y}`);
      }
    }
  }
});

test('walls and lamps keep clear of the kit pieces already standing on the plaza', () => {
  const kit = tokyoLayout().filter(item => !item.branch && item.lateral < -20 && item.at > 3300 && item.at < 4600);
  assert.ok(kit.length > 0);
  for (const part of all.filter(part => part.kind !== 'paving' && part.kind !== 'pool')) {
    for (const item of kit) {
      const lateral = -item.lateral, radius = item.piece === 'street_tree' ? 2.5 : 9;
      const along = Math.max(part.at - item.at, item.at - part.at - part.length, 0);
      const across = Math.max(part.near - lateral, lateral - part.far, 0);
      assert.ok(Math.hypot(along, across) > radius, `${part.kind} at ${part.at} meets ${item.piece} at ${item.at}`);
    }
  }
});

test('the streets mesh carries the plaza without a new draw call', () => {
  const names = root => root.children.map(child => child.name);
  const plaza = createTokyoStreets(3960, 4080, 'high'), medium = createTokyoStreets(3960, 4080, 'medium');
  assert.deepEqual(names(plaza), ['', '', 'Tokyo roadside windows']);
  assert.deepEqual(names(medium), ['', '']);
  const triangles = root => root.children[0].geometry.index.count / 3;
  const side = root => root.children[0].geometry.attributes.position.count;
  assert.ok(side(plaza) > side(createTokyoStreets(3240, 3360, 'high')) + 400, 'the left pavement mesh carries the plaza');
  assert.ok(triangles(plaza) > triangles(medium));
});
