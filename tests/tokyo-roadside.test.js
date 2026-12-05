import test from 'node:test';
import assert from 'node:assert/strict';
import { TOKYO_ROADSIDE, tokyoRoadsideBlocks, tokyoRoadsideQuads } from '../src/tokyo-roadside.ts';
import { createTokyoStreets } from '../src/tokyo-streets.ts';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { ROAD_LIMIT } from '../src/game.js';

const all = tokyoRoadsideBlocks(0, TOKYO_ROADSIDE.until + 200);

test('the open first half kilometre gets a block on both sides', () => {
  for (const side of [-1, 1]) {
    const early = all.filter(block => block.side === side && block.at < 540);
    assert.ok(early.length >= 12, `side ${side}: ${early.length} blocks before 540 m`);
    // No stretch of open ground longer than three bays.
    const stations = early.map(block => block.at);
    for (let i = 1; i < stations.length; i++) assert.ok(stations[i] - stations[i - 1] <= 96, `gap after ${stations[i - 1]} m`);
  }
});

test('blocks stay out of the tunnel, off the drivable width and clear of the kit', () => {
  const kit = tokyoLayout().filter(item => !item.branch && Math.abs(item.lateral) > 20 && Math.abs(item.lateral) < 56);
  for (const block of all) {
    assert.ok(block.at < TOKYO_ROADSIDE.tunnel[0] || block.at > TOKYO_ROADSIDE.tunnel[1], `in the tunnel at ${block.at}`);
    assert.ok(block.at <= TOKYO_ROADSIDE.until);
    assert.ok(block.near >= ROAD_LIMIT + 10, 'never solid, never on the road');
    assert.ok(!kit.some(item => Math.sign(item.lateral) === block.side && Math.abs(item.at - block.at) < 26), `kit piece at ${block.at}`);
  }
});

test('a chunk reports the same blocks whatever range asks for them', () => {
  const chunk = tokyoRoadsideBlocks(240, 360);
  assert.deepEqual(chunk, all.filter(block => block.at >= 240 && block.at < 360));
  assert.ok(chunk.length > 0);
});

test('quads are finite, four corners each, and stand on the ground', () => {
  for (const side of [-1, 1]) {
    const { wall, lit } = tokyoRoadsideQuads(240, 360, side);
    for (const set of [wall, lit]) {
      assert.equal(set.positions.length % 12, 0);
      assert.equal(set.positions.length, set.colors.length);
      assert.ok(set.positions.every(Number.isFinite));
    }
    assert.ok(wall.positions.length > 0 && lit.positions.length > 0);
    assert.ok(lit.colors.every(value => value < .9), 'lamps stay under the bloom threshold');
  }
});

test('the streets mesh carries the blocks without a draw call per block', () => {
  const open = createTokyoStreets(240, 360, 'high'), tunnel = createTokyoStreets(960, 1080, 'high');
  const names = root => root.children.map(child => child.name);
  assert.deepEqual(names(open), ['', '', 'Tokyo roadside windows']);
  assert.deepEqual(names(tunnel), ['', '']);
  const triangles = root => root.children[0].geometry.index.count / 3;
  assert.ok(triangles(open) > triangles(tunnel));
});
