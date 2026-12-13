import test from 'node:test';
import assert from 'node:assert/strict';
import { TOKYO_SPILL, tokyoSpillCells, tokyoSpillQuads } from '../src/tokyo-light-spill.ts';
import { TOKYO_SIDE_STREETS } from '../src/tokyo-layout.ts';
import { TOKYO_WORKSITE } from '../src/tokyo-worksite.ts';
import { createTokyoStreets } from '../src/tokyo-streets.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { ROAD_LIMIT } from '../src/game.js';
import { trackFrame } from '../src/track-paths.ts';

const all = tokyoSpillCells(0, 11_500);
const lit = (from, to, side) => all.filter(cell => cell.side === side && cell.at >= from && cell.at < to);

test('warm spill lies in front of the lit frontages at the crossing and along the homes', () => {
  for (const side of [-1, 1]) {
    assert.ok(lit(600, 830, side).length >= 20, `crossing side ${side}: ${lit(600, 830, side).length} cells`);
    assert.ok(lit(1400, 1900, side).length >= 30, `homes side ${side}: ${lit(1400, 1900, side).length} cells`);
  }
});

test('no spill in the tunnels, Hyperdrive sections, side-street mouths or on the graded worksite side', () => {
  const covered = RACE_TRACKS.tokyo.sections.filter(section => section.type.includes('tunnel'));
  assert.ok(covered.length >= 4);
  for (const cell of all) {
    const to = cell.at + TOKYO_SPILL.cell;
    for (const section of covered) {
      assert.ok(to <= section.from || cell.at >= section.to, `cell at ${cell.at} inside ${section.type} ${section.from}`);
    }
    for (const link of TOKYO_SIDE_STREETS) {
      if (link.side === cell.side) assert.ok(to <= link.from || cell.at >= link.to, `cell at ${cell.at} in a side street`);
    }
    if (cell.side > 0) assert.ok(to <= TOKYO_WORKSITE.from || cell.at >= TOKYO_WORKSITE.to, `graded side at ${cell.at}`);
  }
});

test('a chunk gets the same cells whatever range asks for them', () => {
  const chunk = tokyoSpillCells(600, 720);
  assert.deepEqual(chunk, all.filter(cell => cell.at >= 600 && cell.at < 720));
  assert.ok(chunk.length > 0);
});

test('spill quads are finite, subdued, fade to the pavement and stay on the pavement band', () => {
  const ground = [.3, .31, .29];
  for (const side of [-1, 1]) {
    const { positions, colors, indices } = tokyoSpillQuads(600, 720, side, () => ground);
    assert.ok(indices.length > 0 && indices.length % 3 === 0);
    assert.equal(positions.length, colors.length);
    assert.ok(positions.every(Number.isFinite) && colors.every(Number.isFinite));
    assert.ok(colors.every(value => value < .9), 'under the bloom threshold');
    assert.ok(Math.max(...colors) > ground[0] + .05, 'visibly warmer than the pavement');
    assert.ok(indices.every(index => index < positions.length / 3));
    for (let vertex = 0; vertex < positions.length / 3; vertex++) {
      const [x, y, z] = positions.slice(vertex * 3, vertex * 3 + 3);
      // Find the vertex's station by its distance to the road frame (cells are short, so the nearest of a few frames).
      let best = Infinity, lateral = 0, height = 0;
      for (let station = 590; station <= 730; station += .5) {
        const { point, right, up } = trackFrame('tokyo', station, true);
        const dx = x - point.x, dy = y - point.y, dz = z - point.z;
        const along = Math.abs(dx * right[2] - dz * right[0]);
        if (along < best) {
          best = along;
          lateral = (dx * right[0] + dy * right[1] + dz * right[2]) * side;
          height = dx * up[0] + dy * up[1] + dz * up[2];
        }
      }
      assert.ok(lateral > ROAD_LIMIT && lateral >= 17.68 - .05 && lateral <= 21.9 + .05, `lateral ${lateral}`);
      assert.ok(height > -.025 && height < 0, `height ${height}`);
    }
    // Rim vertices carry the pavement colour, so the pool has no edge.
    const rims = [];
    for (let i = 0; i < colors.length; i += 3) if (colors[i] === ground[0]) rims.push(i);
    assert.ok(rims.length > 0);
  }
});

test('the spill rides in the existing pavement mesh: no new draw call or material', () => {
  const crossing = createTokyoStreets(600, 720, 'high'), tunnel = createTokyoStreets(960, 1080, 'high');
  const names = root => root.children.map(child => child.name);
  assert.deepEqual(names(crossing), ['', '']);
  assert.deepEqual(names(tunnel), ['', '']);
  const { indices } = tokyoSpillQuads(600, 720, -1, () => [0, 0, 0]);
  // The tunnel chunk has 15 plain 8 m segments; the crossing chunk adds two at the side-street edges.
  const perSegment = tunnel.children[0].geometry.index.count / 15;
  assert.equal(crossing.children[0].geometry.index.count, perSegment * 17 + indices.length, 'spill appended to the pavement');
  for (const quality of ['medium', 'high']) {
    const root = createTokyoStreets(600, 720, quality);
    assert.equal(root.children[0].material, root.children[1].material, 'one shared paving material');
  }
});
