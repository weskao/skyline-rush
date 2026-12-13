import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { TOKYO_RAIL } from '../src/tokyo-layout.ts';
import { TOKYO_STATION_DRESSING } from '../src/tokyo-rail-station.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { tokyoStreetInfraPlan, tokyoInfraSlabs } from '../src/tokyo-street-infra-plan.ts';
import { TOKYO_YATAI_BOXES, tokyoYataiPlan } from '../src/tokyo-yatai-plan.ts';
import { tokyoVendorFallbackPlan } from '../src/tokyo-yatai-procedural.ts';
import { tokyoStreamedSlabs } from '../src/tokyo-yatai-streamed.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const source = async () => (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;
const TRIM = ['rail_span_detail', 'rail_span_lights', 'station_bicycle_shed'];
// Kit frame, unscaled (assets-src/tokyo-afterdark/rail_viaduct.py): the running lanes, the rail heads a car drives on,
// the girder flange a car under the deck meets first, and rail_span's own plan.
const LANES = 12.5, RAIL_TOP = 8.55, GIRDER_FLANGE = 6.45, SPAN_HALF = [17.68, 14.01];

/** Every vertex of a kit piece in metres (pieces sit at the kit origin; a mesh's own matrix undoes its quantization). */
function points(kit, name) {
  const node = kit.getObjectByName(name), found = [];
  assert.ok(node, `${name} is in the kit`);
  kit.updateMatrixWorld(true);
  node.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) found.push(new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld));
  });
  return found;
}
const triangles = layer => {
  let total = 0;
  layer.root.traverseVisible(mesh => { if (mesh.isInstancedMesh) total += mesh.count * mesh.geometry.index.count / 3; });
  return total;
};
const draws = layer => {
  let total = 0;
  layer.root.traverseVisible(mesh => { if (mesh.isInstancedMesh && mesh.count) total += 1; });
  return total;
};

test('the viaduct trim stays off the drive surface, above the underpass ceiling and inside the span', async () => {
  const kit = await source();
  for (const name of ['rail_span_detail', 'rail_span_lights']) {
    for (const p of points(kit, name)) {
      assert.ok(Math.abs(p.x) <= SPAN_HALF[0] && Math.abs(p.z) <= SPAN_HALF[1], `${name} leaves the span plan at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
      if (Math.abs(p.x) <= LANES) assert.ok(p.y <= RAIL_TOP, `${name} reaches ${p.y.toFixed(2)} m over the lanes`);
    }
  }
  for (const p of points(kit, 'rail_span_lights')) assert.ok(p.y >= GIRDER_FLANGE, `a downlight hangs to ${p.y.toFixed(2)} m, below the girders`);
  const detail = points(kit, 'rail_span_detail');
  // The overhead-line masts clear the train roof; the plate girders cover the deck edge from soffit to cornice.
  assert.ok(Math.max(...detail.map(p => p.y)) * TOKYO_RAIL.heightScale > RAIL_TOP * TOKYO_RAIL.heightScale + 3.56 + 1.5);
  for (const side of [-1, 1]) {
    const edge = detail.filter(p => p.x * side > 17.3 && p.y < 8);
    assert.ok(Math.min(...edge.map(p => p.y)) < 6.92 && Math.max(...edge.map(p => p.y)) > 7.8, 'plate girder on the deck edge');
  }
  assert.ok(points(kit, 'rail_span_lights').length >= 16, 'at least four downlight panels a span');
});

test('only High and Ultra draw the viaduct lights and the station bicycle shelters; Medium is unchanged', async () => {
  const kit = await source(), layer = createTokyoScenery();
  layer.attach(kit);
  try {
    layer.show(true);
    for (const name of TRIM) assert.equal(layer.root.children.filter(mesh => mesh.name === name).length, name === 'station_bicycle_shed' ? 2 : 1, name);
    for (const quality of ['high', 'ultra', 'medium', 'high']) {
      layer.stream(5000, quality, 0, false);
      for (const mesh of layer.root.children.filter(child => TRIM.includes(child.name))) {
        assert.equal(mesh.visible && mesh.count > 0, quality !== 'medium', `${mesh.name} on ${quality}`);
      }
    }
    // LOCAL-NODE, base 42d175b4, no train on the line. Medium is unchanged through the station area: a fixed piece
    // that pushed a house or shop out of the layout would show here (a shelter at 5367 m removed a noren shop).
    // 2026-12-11: from 5000 m the stream reaches the 5450 m Hyperdrive bore, whose rail lines now stand behind its
    // walls (tunnel-interior.md): +164 triangles there (29,018 / 20,889 / 14,205 before); 4700 and 4800 m unchanged.
    for (const [at, medium, mediumDraws] of [[4700, 32_644, 23], [4800, 31_464, 26], [5000, 29_182, 24], [5200, 21_053, 24], [5400, 14_533, 24]]) {
      layer.stream(at, 'medium', 0, false);
      assert.deepEqual([triangles(layer), draws(layer)], [medium, mediumDraws], `Medium at ${at} m`);
    }
    // High at the deck was 69,250 triangles in 29 draws: the trim adds 2,202 and three draws (lights, shelter, its lamp).
    // 2026-12-11: 71,452 before the Hyperdrive bore's rail lines moved behind its walls (+1,408, same 32 draws).
    layer.stream(5000, 'high', 0, false);
    assert.deepEqual([triangles(layer), draws(layer)], [72_860, 32]);
  } finally {
    layer.detach();
  }
});

test('each station bicycle shelter stands over its rack, clear of the road, with its posts behind the bicycles', async () => {
  const kit = await source(), layout = tokyoLayout();
  const sheds = layout.filter(item => item.piece === 'station_bicycle_shed');
  assert.equal(sheds.length, 3);
  for (const shed of sheds) {
    assert.equal(shed.highOnly, true);
    const rack = layout.find(item => item.piece === 'station_bicycle_rack' && item.at === shed.at);
    assert.ok(rack && rack.lateral === shed.lateral && rack.yaw === shed.yaw, `the rack at ${shed.at} m is under its shelter`);
    assert.ok(Math.abs(shed.lateral) - 2.4 > 15, 'outside the racing shoulder');
  }
  const shed = points(kit, 'station_bicycle_shed'), [rack] = footprintBoxes('station_bicycle_rack');
  // glTF -z is away from the road at a rack's yaw: the post row is behind the rack's own box, the roof above its band.
  for (const p of shed) assert.ok(p.y >= rack[4] || p.z < rack[2] - .05, `shelter meets the bicycles at ${p.y.toFixed(2)} m`);
  assert.ok(Math.min(...shed.map(p => p.y)) < .05, 'posts reach the paving');
});

test('both forecourts receive their authored vendors on the detailed and fallback street, clear of solid scenery', () => {
  const index = createClashIndex();
  for (const item of tokyoLayout()) if (!['tower', 'tower_far', 'commuter_car'].includes(item.piece)) index.add(placedSlabs(item, footprintBoxes(item.piece)), item);
  for (const item of tokyoStreetInfraPlan()) index.add(tokyoInfraSlabs(item), item);
  for (const slabs of tokyoStreamedSlabs(RACE_TRACKS.tokyo.length)) index.add(slabs, { piece: 'streamed prop' });
  const detailed = tokyoYataiPlan(), fallback = tokyoVendorFallbackPlan();
  assert.ok(TOKYO_STATION_DRESSING.length >= 6);
  for (const row of TOKYO_STATION_DRESSING) {
    const item = detailed.find(item => item.node === row.species && item.at === row.at && item.lateral === row.lateral);
    const label = `${row.species}@${row.at}/${row.lateral}`;
    assert.ok(item, `${label} is missing from the streamed vendor plan`);
    assert.ok(fallback.includes(item), `${label} is missing from the fallback street`);
    assert.equal(item.yaw, row.yaw, `${label} faces the road`);
    assert.ok(item.height >= -.12 && item.height < -.025, `${label} sits on the station pavement`);
    assert.ok(row.at > TOKYO_RAIL.from - 140 && row.at < TOKYO_RAIL.to + 140, `${row.species} is in the station area`);
    const boxes = TOKYO_YATAI_BOXES[item.node];
    assert.ok(Math.abs(item.lateral) - boxes[0][5] >= 17.5, `${label} is behind the pedestrian railing`);
    const slabs = placedSlabs(item, boxes);
    assert.equal(index.clash(slabs)?.piece, undefined, label);
    index.add(slabs, { piece: item.node });
  }
});
