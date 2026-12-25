import test from 'node:test';
import assert from 'node:assert/strict';
import * as roadside from '../src/tokyo-roadside.ts';
import { TOKYO_ROADSIDE, tokyoRoadsideBlocks, tokyoRoadsideQuads } from '../src/tokyo-roadside.ts';
import { drawRoadsideFacade } from '../src/tokyo-roadside-facade.ts';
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

// Every quad of one block's facade, in block coordinates [along, lateral, height].
const partsOf = block => {
  const parts = [];
  drawRoadsideFacade(block, (set, rgb, shade, corners, part) => parts.push({ set, rgb: rgb.map(v => v * shade), corners, part }));
  return parts;
};

test('every block has a part standing proud of its street face above the ground floor', () => {
  for (const block of all) {
    const proud = partsOf(block).filter(({ set, corners }) => set === 'wall'
      && corners.some(([, lateral, height]) => lateral <= block.near - .15 && height >= 2.2));
    assert.ok(proud.length > 0, `flat street face at ${block.at} side ${block.side}`);
  }
});

test('three facade silhouettes, never three alike side by side', () => {
  assert.ok(new Set(all.map(block => block.facade)).size >= 3);
  const silhouette = block => [...new Set(partsOf(block).map(part => part.part))].sort().join();
  assert.ok(new Set(all.map(silhouette)).size >= 3, 'the facade types differ in parts, not only in colour');
  for (const side of [-1, 1]) {
    const row = all.filter(block => block.side === side);
    for (let i = 2; i < row.length; i++) {
      if (row[i].at - row[i - 2].at !== 48) continue; // three neighbouring bays
      assert.ok(!(row[i].facade === row[i - 1].facade && row[i].facade === row[i - 2].facade), `three alike at ${row[i].at}`);
    }
  }
});

test('ground floors carry a lit shopfront and a coloured awning or noren', () => {
  for (const block of all) {
    const parts = partsOf(block);
    const shop = parts.filter(part => part.part === 'shopfront');
    assert.ok(shop.length > 0 && shop.every(part => part.set === 'lit'), `no lit shopfront at ${block.at}`);
    assert.ok(shop.every(part => part.corners.every(([, , height]) => height < 3.2)), 'the shopfront is on the ground floor');
    const width = shop.reduce((sum, { corners }) => sum + Math.abs(corners[1][0] - corners[0][0]), 0);
    assert.ok(width >= .6, `shopfront spans ${width} of the block at ${block.at}`);
    assert.ok(parts.some(part => part.part === 'awning' && part.set === 'wall'), `no awning at ${block.at}`);
    for (const part of parts) {
      assert.equal(part.corners.length, 4);
      assert.ok(part.corners.flat().every(Number.isFinite));
      if (part.set === 'lit') assert.ok(part.rgb.every(value => value < .9));
    }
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

// 2026-12-11 owner: no roadside building that is only a plain box (street-details/shopping-street.webp,
// neighborhood-street-life.webp).
const heights = parts => parts.flatMap(part => part.corners.map(([, , height]) => height));
const laterals = part => part.corners.map(([, lateral]) => lateral);
const wallTop = parts => Math.max(...heights(parts.filter(part => part.part === 'body')));

test('every block is more than one box volume: a closed rooftop volume set back from the street face', () => {
  for (const block of all) {
    const parts = partsOf(block), setback = parts.filter(part => part.part === 'setback');
    assert.ok(setback.length >= 4, `${setback.length} setback faces at ${block.at}/${block.side}`);
    assert.ok(setback.every(part => Math.min(...laterals(part)) >= block.near + 1.5), `setback on the street face at ${block.at}`);
    assert.ok(Math.max(...heights(setback)) > wallTop(parts) + 1, `setback no taller than the street wall at ${block.at}`);
    // The volume shows a front, both ends and a lid.
    const facing = new Set(setback.map(({ corners: [a, b, c] }) => a[0] === b[0] ? 'end' : a[2] === c[2] ? 'lid' : 'front'));
    assert.deepEqual([...facing].sort(), ['end', 'front', 'lid'], `open setback at ${block.at}`);
  }
});

test('every roof carries rooftop units behind its parapet or eaves', () => {
  for (const block of all) {
    const parts = partsOf(block), units = parts.filter(part => part.part === 'rooftop'), wall = wallTop(parts);
    assert.ok(units.length >= 4, `no rooftop unit at ${block.at}/${block.side}`);
    assert.ok(units.every(part => Math.min(...heights([part])) >= wall - .05 && Math.min(...laterals(part)) >= block.near + .5),
      `a rooftop unit hangs over the street at ${block.at}`);
    assert.ok(parts.some(part => part.part === (block.facade === 0 ? 'roof' : 'cap')), `no crown at ${block.at}`);
  }
});

test('upper windows sit in a recessed bay closed by reveals on every floor', () => {
  for (const block of all) {
    const parts = partsOf(block), windows = parts.filter(part => part.part === 'window');
    assert.ok(windows.length > 0);
    assert.ok(windows.every(part => laterals(part).every(lateral => lateral >= block.near + .2)), `flush window at ${block.at}`);
    const reveals = parts.filter(part => part.part === 'reveal');
    assert.equal(reveals.length, (block.floors - 1) * 4, `reveals at ${block.at}`);
    for (const part of reveals) {
      const low = Math.min(...laterals(part)), high = Math.max(...laterals(part));
      assert.ok(Math.abs(low - block.near) < 1e-9 && high >= block.near + .2, `a reveal short of the street face at ${block.at}`);
    }
  }
});

test('shop signs: a lit name board on every fascia, a lit blade sign standing out on at least a third of the blocks', () => {
  let blades = 0;
  for (const block of all) {
    const parts = partsOf(block), board = parts.filter(part => part.part === 'sign');
    assert.ok(board.length && board.every(part => part.set === 'lit' && heights([part]).every(h => h >= 2.4 && h <= 3.2)),
      `no name board at ${block.at}`);
    const blade = parts.filter(part => part.part === 'blade');
    if (!blade.length) continue;
    blades++;
    for (const part of blade) {
      assert.ok(part.corners.every(([along]) => along === part.corners[0][0]), 'a blade sign stands square to the facade');
      assert.ok(Math.min(...laterals(part)) < block.near - .3, 'and out over the pavement');
      assert.ok(Math.min(...heights([part])) >= 3.2, 'above the shop canopy');
    }
    assert.ok(blade.some(part => part.set === 'lit'));
  }
  assert.ok(blades >= all.length / 3, `${blades} of ${all.length} blocks carry a blade sign`);
});

test('the clearance box covers every drawn part, rooftop included', () => {
  assert.equal(typeof roadside.roadsideBox, 'function');
  for (const block of all) {
    const [, , , , top] = roadside.roadsideBox(block);
    assert.ok(Math.max(...heights(partsOf(block))) <= top, `parts above the clearance box at ${block.at}`);
  }
});

test('the detail stays within the streets mesh triangle budget', () => {
  // Tokyo's Medium scenery gate (docs/performance/tokyo-medium-triangle-gate.md) has little headroom.
  const quads = all.reduce((sum, block) => sum + partsOf(block).length, 0);
  assert.ok(quads / all.length <= 90, `${(quads / all.length).toFixed(1)} quads per block`);
});
