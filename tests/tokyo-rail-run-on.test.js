import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Matrix4, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { clashDepth, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoDetailBlocker, tokyoKitBlocks, tokyoLayout, tokyoRunOn } from '../src/tokyo-clearance.ts';
import { TOKYO_ROADSIDE, tokyoRoadsideBlocks } from '../src/tokyo-roadside.ts';
import { WORLD_THEMES, blocksLandmark, detailPlan } from '../src/world-tour-scene.js';
import { PROP_REACH, blocksTokyoBranch, detailSetPlan, isSolidProp, propParts, sceneryPlan, tokyoPropSlabs, tokyoRunOnShifts }
  from '../src/world-tour-scenery.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const CHUNKS = Math.floor(RACE_TRACKS.tokyo.length / 120) + 1;
// The streamed rail lines Medium and High draw with the kit: a cross-street train or viaduct that reaches into the road.
const lines = [];
for (let chunk = 0; chunk < CHUNKS; chunk++)
  for (const item of sceneryPlan('tokyo', chunk))
    if ((item.kind === 'train' || item.kind === 'rail-viaduct') && isSolidProp(item)) lines.push(item);
const name = item => `${item.kind} ${item.distance.toFixed(1)} m side ${item.side}`;

async function kitLayer() {
  const layer = createTokyoScenery();
  layer.attach((await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene);
  layer.show(true);
  return layer;
}
// The line as the scene draws it (world-tour-scene.js), local to its placement.
const drawn = (layer, item, quality) => {
  const model = layer.roadside(item.kind, item.size, quality, propParts(item.kind), tokyoRunOn(item));
  model.updateMatrixWorld(true);
  return model;
};

// Lateral extent of every mesh of a placed roadside model, metres from the centre line (+ right).
function spans(model, item) {
  const out = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const box = new Box3().setFromObject(mesh);
    out.push([item.side * item.offset + box.min.x, item.side * item.offset + box.max.x]);
  });
  return out;
}

test('every Tokyo rail line that meets the road runs on off both sides of it, never solid where it is not', async () => {
  assert.ok(lines.length >= 10, `${lines.length} rail lines`);
  const layer = await kitLayer(), stopped = new Set();
  try {
    for (const quality of ['medium', 'high']) for (const item of lines) {
      const at = `${name(item)} (${quality})`, parts = propParts(item.kind), kept = tokyoRunOn(item), { away, across } = tokyoRunOnShifts(item);
      const meshes = spans(drawn(layer, item, quality), item);
      // Within sight of the road: rail geometry starts within 30 m past the road's solid reach, on each side, unless a
      // structure that never moves stands right there (the line then stops short of it, see the next test).
      for (const side of [-1, 1]) {
        if (!kept.includes((side === item.side ? away : across)[0])) { stopped.add(`${name(item)} ${side}`); continue; }
        assert.ok(meshes.some(([min, max]) => side * (side > 0 ? min : max) >= PROP_REACH - 1e-6
          && side * (side > 0 ? min : max) < PROP_REACH + 30), `${at}: no rail on the ${side < 0 ? 'left' : 'right'}`);
      }
      // The kit's own spans keep to the solid envelope within the road's reach: what closes the road between them is the
      // bridge (tokyo-rail-line.js; kerb to kerb in tests/tokyo-rail-bridge.test.js), never a kit span.
      const lo = item.side * item.offset + Math.min(...parts.map(b => b.min.x)) * item.size;
      const hi = item.side * item.offset + Math.max(...parts.map(b => b.max.x)) * item.size;
      for (const [min, max] of meshes) if (max > -PROP_REACH + 1e-6 && min < PROP_REACH - 1e-6)
        assert.ok(min >= lo - .01 && max <= hi + .01, `${at}: drawn at ${min.toFixed(1)}..${max.toFixed(1)} m outside its solid envelope`);
    }
  } finally {
    layer.detach();
  }
  assert.ok(stopped.size <= 4, `${stopped.size} line ends stop at the road: ${[...stopped].join(', ')}`);
});

// Triangle boxes merged per 2 m cell of x and height: the drawn shape, not each mesh's whole bounding box.
function drawnSlabs(model, item) {
  const inv = new Matrix4().copy(model.matrixWorld).invert(), local = new Matrix4(), p = new Vector3(), cells = new Map();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    local.multiplyMatrices(inv, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index, count = index ? index.count : pos.count;
    for (let t = 0; t < count; t += 3) {
      const tri = new Box3();
      for (let k = 0; k < 3; k++) tri.expandByPoint(p.fromBufferAttribute(pos, index ? index.getX(t + k) : t + k).applyMatrix4(local));
      if (tri.max.y <= .3) continue; // ground-level ballast and shadows
      const centre = tri.getCenter(p), key = `${Math.floor(centre.x / 2)},${Math.floor(centre.y / 2)}`;
      (cells.get(key) ?? cells.set(key, new Box3()).get(key)).union(tri);
    }
  });
  const boxes = [...cells.values()].map(b => [b.min.x, Math.max(.3, b.min.y), b.min.z, b.max.x, b.max.y, b.max.z]);
  return placedSlabs({ at: item.distance, lateral: item.side * item.offset, scale: [item.size, item.size, item.size] }, boxes);
}

test('no drawn Tokyo rail line runs through a building, a street block or a prop on High', async () => {
  // 2026-12-07: the run-on spans were in no footprint, so 178 kit pieces, street blocks and props stood across them.
  const UNPLACED = new Set(['tower', 'tower_far', 'commuter_car']);
  const landmarks = item => WORLD_THEMES.tokyo.landmarks.some(l => blocksLandmark('tokyo', l, item));
  const others = [
    ...tokyoLayout().filter(item => !UNPLACED.has(item.piece)).map(item => ({ name: `${item.piece}@${item.at.toFixed(0)}`,
      slabs: placedSlabs(item, footprintBoxes(item.piece)) })),
    ...tokyoRoadsideBlocks(0, TOKYO_ROADSIDE.until + TOKYO_ROADSIDE.bay).map(b => ({ name: `street block@${b.at}/${b.side}`,
      slabs: placedSlabs({ at: b.at, lateral: b.side * (b.near + b.far) / 2 },
        [[-(b.far - b.near) / 2, 0, -b.length / 2, (b.far - b.near) / 2, b.floors * TOKYO_ROADSIDE.floor, b.length / 2]]) })),
  ];
  const blocker = tokyoDetailBlocker(landmarks);
  for (let chunk = 0; chunk < CHUNKS; chunk++) {
    for (const item of [...detailPlan('tokyo', chunk, 'high', true), ...detailSetPlan('tokyo', chunk, 'high', blocker, true)]) {
      const solid = isSolidProp(item);
      if (!solid && (['train', 'rail-viaduct', 'night-shop', 'sign-stack'].includes(item.kind) || tokyoKitBlocks(item, true))) continue;
      if (!solid && blocksTokyoBranch(item)) continue;
      others.push({ name: `${item.kind}@${item.distance.toFixed(0)}`, distance: item.distance, slabs: tokyoPropSlabs(item) });
    }
  }
  const layer = await kitLayer(), found = [];
  try {
    for (const item of lines) {
      const slabs = drawnSlabs(drawn(layer, item, 'high'), item);
      // shortcut: .25 m absorbs the GLB rail bed reaching past its measured parts; tighten if the kit footprints are re-measured.
      for (const other of others) if (other.distance !== item.distance && clashDepth(slabs, other.slabs) > .25)
        found.push(`${name(item)} <> ${other.name} ${clashDepth(slabs, other.slabs).toFixed(2)}`);
    }
  } finally {
    layer.detach();
  }
  assert.deepEqual(found, []);
});
