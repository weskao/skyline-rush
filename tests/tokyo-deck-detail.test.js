import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createTokyoDeckDetail, tokyoDeckSpans, tokyoTrainLightQuads } from '../src/tokyo-deck-detail.ts';
import { TOKYO_RAIL, TOKYO_TRAIN, tokyoTrainParts } from '../src/tokyo-layout.ts';
import { trackFrame } from '../src/track-paths.ts';

const DECK = 8.40 * TOKYO_RAIL.heightScale, RAIL_HEAD = 8.55 * TOKYO_RAIL.heightScale;

/** Road-relative [along, lateral, height] of a world point, by the nearest sampled station. */
function roadRelative(point) {
  let best = { error: Infinity };
  for (let at = TOKYO_RAIL.from - 20; at <= TOKYO_RAIL.to + 20; at += .5) {
    const frame = trackFrame('tokyo', at, true), delta = point.clone().sub(frame.point);
    const along = delta.dot(new Vector3(...frame.forward));
    if (Math.abs(along) < best.error) best = { error: Math.abs(along), at: at + along, lateral: delta.dot(new Vector3(...frame.right)), height: delta.dot(new Vector3(...frame.up)) };
  }
  return best;
}

test('deck relief lies flat on the rail deck: inside its span and parapets, never above the rail heads the car drives on', () => {
  assert.equal(tokyoDeckSpans().length, 15);
  const detail = createTokyoDeckDetail();
  assert.deepEqual(detail.meshes.map(mesh => mesh.name), ['Tokyo rail deck track', 'Tokyo train light on the deck']);
  for (const mesh of detail.meshes) {
    const position = mesh.geometry.getAttribute('position');
    assert.ok(position.count > 0 && position.count % 6 === 0);
    for (let i = 0; i < position.count; i++) {
      const { at, lateral, height } = roadRelative(new Vector3().fromBufferAttribute(position, i));
      assert.ok(at >= TOKYO_RAIL.from - .6 && at <= TOKYO_RAIL.to + .6, `${mesh.name} vertex at ${at.toFixed(1)} m is off the deck`);
      assert.ok(Math.abs(lateral) <= 12.5, `${mesh.name} vertex ${lateral.toFixed(2)} m from the centre is past the parapet`);
      assert.ok(height > DECK && height < RAIL_HEAD, `${mesh.name} vertex at ${height.toFixed(3)} m is not between the deck top and the rail head`);
    }
  }
  detail.dispose();
});

test('the train light runs with the train both ways, stays on the deck as the train runs off it, and goes with the train', () => {
  const detail = createTokyoDeckDetail(), mesh = detail.meshes[1], light = mesh.geometry, position = light.getAttribute('position');
  const parked = Array.from(position.array);
  const reach = (quads, shift) => [Math.min(...quads.map(q => Math.min(q[3], q[4]))) + shift, Math.max(...quads.map(q => Math.max(q[3], q[4]))) + shift];
  const onDeck = () => {
    for (let i = 0; i < position.count; i++) {
      const vertex = new Vector3().fromBufferAttribute(position, i), { at, lateral, height } = roadRelative(vertex);
      assert.ok(at >= TOKYO_RAIL.from - .6 && at <= TOKYO_RAIL.to + .6 && Math.abs(lateral) <= 12.5 && height > DECK && height < RAIL_HEAD, 'still lying on the deck');
      assert.ok(light.boundingSphere.distanceToPoint(vertex) <= 1e-4, 'culled by where it is now');
    }
  };
  // The parked train spans 4936–5008 m on the 4880–5300 m deck: these shifts keep every pool on it.
  for (const [shift, dir] of [[140, 1], [280, 1], [-40, -1], [140, -1]]) {
    detail.move(shift, dir);
    assert.equal(mesh.visible, true);
    const quads = tokyoTrainLightQuads(dir), [from, to] = reach(quads, shift);
    for (let i = 0; i < position.count; i++) {
      const { at } = roadRelative(new Vector3().fromBufferAttribute(position, i));
      assert.ok(at >= from - .6 && at <= to + .6, `light vertex at ${at.toFixed(1)} m is not with the train (${from.toFixed(1)}–${to.toFixed(1)})`);
    }
    onDeck();
  }
  for (const shift of [330, 600, -120, -400]) { detail.move(shift, shift > 0 ? 1 : -1); onDeck(); } // running off either end
  detail.move(Number.NaN);
  assert.equal(mesh.visible, false, 'no train on the line, no light on the deck');
  detail.move(0);
  assert.equal(mesh.visible, true);
  assert.deepEqual(Array.from(position.array), parked, 'back at the station, the same light');
  detail.dispose();
});

test('a train running toward the start lights the deck ahead of its low end and red behind its high end', () => {
  const parts = tokyoTrainParts(), [head, tail] = tokyoTrainLightQuads(-1);
  assert.equal(head[3], parts[0].from);
  assert.ok(head[4] < head[3], 'headlight pool ahead, toward the start');
  assert.equal(tail[3], parts.at(-1).to);
  assert.ok(tail[4] > tail[3]);
  assert.deepEqual(tokyoTrainLightQuads(-1).slice(2), tokyoTrainLightQuads().slice(2), 'the same window spill');
});

test('the train light lies beside and beyond the train at its station, never under it', () => {
  const parts = tokyoTrainParts(), [head, tail, ...spill] = tokyoTrainLightQuads();
  assert.equal(head[3], parts.at(-1).to);
  assert.equal(tail[3], parts[0].from);
  assert.ok(head[4] > head[3] && tail[4] < tail[3]);
  assert.equal(spill.length, parts.length * 2);
  for (const [l0, l1, , from, to] of spill) {
    const part = parts.find(p => p.from === from && p.to === to);
    assert.ok(part, 'spill follows a solid part');
    assert.ok(l0 === part.left || l0 === part.right);
    assert.ok(Math.abs(l1 - TOKYO_TRAIN.lateral) > Math.abs(l0 - TOKYO_TRAIN.lateral), 'spill fades away from the train');
  }
});
