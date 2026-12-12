// Tokyo residential lanes (住宅巷口): the pure placement plan against the shipped GLB and everything it must give way to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_HOME_PIECES, TOKYO_JP_PARCEL_PIECES, TOKYO_YARD_PIECES, TOKYO_HOMES_MODEL } from '../src/tokyo-homes-manifest.ts';
import { TOKYO_JP_PARCELS, tokyoParcelParts } from '../src/tokyo-jp-parcels.ts';
import {
  TOKYO_ALLEY, TOKYO_HOME_BOUNDS, homeBox, homeCorner, homeSlabs, tokyoHomeGround, tokyoHomesPlan, tokyoParcelHouse,
} from '../src/tokyo-homes.ts';
import { clashDepth, createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoLayout, tokyoRunOn } from '../src/tokyo-clearance.ts';
import { TOKYO_FOOTPRINTS } from '../src/tokyo-footprints.ts';
import { roadsideSlabs, tokyoRoadsideBlocks } from '../src/tokyo-roadside.ts';
import { blocksTokyoShortcut } from '../src/tokyo-shortcuts.ts';
import { profileRoad } from '../src/track-profile-road.ts';
import { landmarkSafePlan } from '../src/world-tour-scene.js';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs, tokyoSpanSlabs } from '../src/world-tour-scenery.js';
import { TOKYO_YATAI_BOXES, tokyoYataiPlan } from '../src/tokyo-yatai-plan.ts';
import { tokyoVendorFallbackPlan } from '../src/tokyo-yatai-procedural.ts';
import { tokyoResidentialPoles } from '../src/tokyo-residential-poles.ts';
import { TOKYO_INFRA_BOXES, tokyoInfraCables, tokyoInfraSlabs, tokyoStreetInfraPlan } from '../src/tokyo-street-infra-plan.ts';
import { tokyoStreamedSlabs } from '../src/tokyo-yatai-streamed.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const plan = tokyoHomesPlan();
const road = profileRoad('tokyo');
const corners = item => {
  const [x0, z0, x1, z1] = TOKYO_HOME_BOUNDS[item.piece];
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => homeCorner(item, x, z));
};
const houses = plan.items.filter(item => TOKYO_HOME_PIECES.includes(item.piece));
/** Each parcel's plan items, matched to its parts by piece and exact place (undefined where a part is missing). */
const parcels = TOKYO_JP_PARCELS.map(([at, lateral, kind, turn]) => {
  const house = tokyoParcelHouse(at, lateral, turn);
  return { at, lateral, kind, parts: tokyoParcelParts(kind, TOKYO_HOME_BOUNDS).map(({ piece, x, z }) => {
    const [partAt, partLateral] = homeCorner(house, x, z);
    return plan.items.find(item => item.piece === piece && Math.abs(item.at - partAt) < 1e-6 && Math.abs(item.lateral - partLateral) < 1e-6);
  }) };
});
const parcelItems = new Set(parcels.flatMap(parcel => parcel.parts));
const inParcel = item => parcelItems.has(item);
/** Stretches the plan builds in: the lanes and each parcel's neighbourhood (a parcel may stand far past the lanes). */
const windows = [[1300, 3800], ...TOKYO_JP_PARCELS.map(([at]) => [at - 60, at + 60])];
const chunksOf = ([from, to]) => Array.from({ length: Math.floor(to / SCENERY_CHUNK_METRES) - Math.floor(from / SCENERY_CHUNK_METRES) + 1 },
  (_, i) => Math.floor(from / SCENERY_CHUNK_METRES) + i);

test('the Japanese house has a grounded detailed mesh and a cheaper matching LOD', async () => {
  const { scene } = await parseGlb(readFileSync(new URL(`../public/${TOKYO_HOMES_MODEL.url}`, import.meta.url)));
  scene.updateMatrixWorld(true);
  const detailed = scene.getObjectByName('home_japanese');
  const medium = scene.getObjectByName('home_japanese_medium');
  assert.ok(detailed?.isMesh && medium?.isMesh, 'the scan and its LOD are in the shipped kit');
  const box = new Box3().setFromObject(detailed);
  const lodBox = new Box3().setFromObject(medium);
  const triangles = mesh => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  assert.ok(box.max.x - box.min.x >= 8 && box.max.x - box.min.x <= 10);
  assert.ok(box.max.y >= 5 && box.max.y <= 8 && Math.abs(box.min.y) < .02);
  assert.ok(box.min.distanceTo(lodBox.min) < .02 && box.max.distanceTo(lodBox.max) < .02);
  assert.ok(triangles(detailed) <= 2200 && triangles(medium) <= 800);
  assert.ok(triangles(medium) < triangles(detailed) / 2);
  assert.equal(detailed.material, medium.material);
  assert.ok(detailed.material.map);
  const ray = new Raycaster(), origin = new Vector3(), towardHouse = new Vector3(0, 0, -1);
  for (const mesh of [detailed, medium]) {
    let filled = 0;
    for (let column = -8; column <= 8; column++) {
      for (let row = 3; row <= 11; row++) {
        ray.set(origin.set(column * .3, row * .3, 10), towardHouse);
        if (ray.intersectObject(mesh).length) filled++;
      }
    }
    assert.ok(filled >= 130, `${mesh.name} silhouette leaves holes through the facade (${filled}/153 rays hit)`);
  }
  const scanLots = houses.filter(item => item.piece === 'home_japanese');
  assert.equal(scanLots.length, 3);
  for (const lot of scanLots) {
    const width = (box.max.x - box.min.x) * lot.scale[0];
    // The frontage is the parcel's nearest corner to the road: a bare house at lateral 32 fronts at 27.6 m.
    const frontage = Math.min(...parcels.find(parcel => parcel.parts[0] === lot).parts.flatMap(corners).map(([, l]) => Math.abs(l)));
    assert.ok(width >= 8 && width <= 10 && frontage < 28, `detached house on roadside lot ${lot.at} (frontage ${frontage.toFixed(1)} m)`);
  }
});

test('the Japanese houses leave the surrounding residential kit and street fixtures clear', () => {
  const index = createClashIndex();
  for (const item of plan.items) if (!inParcel(item)) index.add(homeSlabs(item), item.piece);
  for (const item of tokyoYataiPlan()) index.add(placedSlabs(item, TOKYO_YATAI_BOXES[item.node]), item.node);
  for (const item of [...tokyoStreetInfraPlan(), ...tokyoResidentialPoles()]) index.add(tokyoInfraSlabs(item), item.piece);
  for (const part of plan.items.filter(inParcel)) {
    assert.equal(index.clash(homeSlabs(part)), undefined, `${part.piece} at ${part.at.toFixed(1)} is clear of reserved lots and fixtures`);
  }
});

test('Japanese parcels: one walled and gated, one open with no wall, one walled along its front, each placed whole', () => {
  for (const { at, kind, parts } of parcels) {
    assert.ok(parts.every(Boolean), `${kind} parcel at ${at} is placed whole`);
    assert.equal(new Set(parts.map(part => part.height)).size, 1, `${kind} parcel stands on one level`);
    const count = test => parts.filter(part => test(part.piece)).length;
    const perimeter = count(piece => TOKYO_JP_PARCEL_PIECES.includes(piece)), plants = count(piece => piece.startsWith('garden_'));
    assert.equal(count(piece => piece === 'home_japanese'), 1);
    if (kind === 'open') assert.equal(perimeter, 0, 'the open parcel has no wall');
    else assert.ok(count(piece => piece === 'jp_gate') === 1 && count(piece => piece === 'jp_pillar') === 2, `${kind} parcel has a gate between pillars`);
    if (kind === 'walled') assert.ok(count(piece => piece === 'jp_wall_corner') === 4 && count(piece => piece === 'jp_wall') >= 14, 'walled on all four sides');
    assert.ok(kind === 'fronted' ? plants === 0 : plants >= 2, `${kind} parcel's yard planting`);
  }
  assert.ok(parcels[0].parts.some(part => part.piece === 'garden_pine') && parcels[1].parts.some(part => part.piece === 'garden_maple'),
    'the walled and the open yards are planted differently');
  assert.deepEqual(new Set(TOKYO_JP_PARCELS.map(([, , kind]) => kind)), new Set(['walled', 'open', 'fronted']));
});

test('every Japanese parcel shows from the road: no building between the driver and its front, alongside or on the approach', () => {
  // The walled parcel first stood behind a kit house straight out (1380 m), then behind kit fronts on the approach (1920 m).
  for (const { at, lateral, kind, parts } of parcels) {
    const house = parts.find(part => part.piece === 'home_japanese'), side = Math.sign(lateral);
    const near = item => Math.abs(item.at - at) < 60;
    const buildings = [
      ...tokyoLayout().filter(item => near(item) && TOKYO_FOOTPRINTS[item.piece]).map(item => [item.piece, placedSlabs(item, footprintBoxes(item.piece))]),
      ...tokyoRoadsideBlocks(at - 60, at + 60).map(block => ['roadside block', roadsideSlabs(block)]),
      ...plan.items.filter(item => near(item) && !inParcel(item)).map(item => [item.piece, homeSlabs(item)]),
    ];
    const [targetAt, targetLateral] = [house.at, house.lateral];
    // A driver in the outer lane on that side, alongside and 20–35 m before the parcel, looking at the house over the
    // lowest footprint band (kerb rails, work barriers) as the browser ray from the chase camera does.
    for (const back of [0, 20, 35]) for (let t = .15; t < .96; t += .05) {
      const point = { at: at - back + (targetAt - at + back) * t, lateral: side * 7.5 + (targetLateral - side * 7.5) * t };
      const eye = placedSlabs({ ...point, yaw: 0, scale: [1, 1, 1] }, [[-.1, 2.7, -.1, .1, 3.2, .1]]);
      for (const [name, slabs] of buildings) {
        assert.ok(clashDepth(eye, slabs) <= .05, `${kind} parcel at ${at} is hidden by ${name} from ${back} m before it`);
      }
    }
  }
});

test('tokyo-homes: plan bounds are the shipped GLB node bounds', async () => {
  const gltf = await parseGlb(readFileSync(new URL(`../public/${TOKYO_HOMES_MODEL.url}`, import.meta.url)));
  gltf.scene.updateMatrixWorld(true);
  for (const piece of [...TOKYO_HOME_PIECES, ...TOKYO_YARD_PIECES]) {
    const node = gltf.scene.getObjectByName(piece);
    assert.ok(node, `${piece} node`);
    const b = new Box3().setFromObject(node);
    const measured = [b.min.x, b.min.z, b.max.x, b.max.z, b.max.y];
    TOKYO_HOME_BOUNDS[piece].forEach((v, i) => assert.ok(Math.abs(v - measured[i]) <= .02, `${piece}[${i}] ${v} vs ${measured[i]}`));
    // The lane paving is lifted 3 cm (yard.py) so it never z-fights the street ground; everything else stands on z = 0.
    assert.ok(Math.abs(b.min.y - (piece === 'alley_lane' ? .03 : 0)) <= .02, `${piece} stands on its origin (${b.min.y})`);
  }
});

test('tokyo-homes: a lived-in amount of housing down both sides', () => {
  assert.ok(plan.alleys.length >= 40, `${plan.alleys.length} alleys`);
  for (const side of [-1, 1]) assert.ok(plan.alleys.filter(a => a.side === side).length >= 15, `side ${side}`);
  assert.ok(houses.length >= 150, `${houses.length} houses`);
  for (const piece of [...TOKYO_HOME_PIECES, ...TOKYO_YARD_PIECES]) assert.ok(plan.items.some(i => i.piece === piece), `${piece} used`);
});

test('tokyo-homes: every piece clears the kit, roadside blocks, props, run-ons, details and both shortcuts', () => {
  const index = createClashIndex();
  for (const item of tokyoLayout()) if (TOKYO_FOOTPRINTS[item.piece]) index.add(placedSlabs(item, footprintBoxes(item.piece)), `kit ${item.piece}@${item.at}`);
  for (const window of windows) for (const block of tokyoRoadsideBlocks(...window)) index.add(roadsideSlabs(block), `roadside@${block.at}`);
  for (const chunk of new Set(windows.flatMap(chunksOf))) {
    for (const prop of landmarkSafePlan('tokyo', chunk, false, true)) {
      index.add(tokyoPropSlabs(prop), `prop ${prop.kind}@${prop.s}`);
      for (const dx of tokyoRunOn(prop)) index.add(tokyoSpanSlabs(prop, dx), `run-on ${prop.kind}`);
    }
    for (const detail of detailSetPlan('tokyo', chunk, 'high', null, true)) index.add(tokyoPropSlabs(detail), `detail ${detail.kind}`);
  }
  for (const item of plan.items) {
    const hit = index.clash(homeSlabs(item));
    assert.equal(hit, undefined, `${item.piece} at ${item.at.toFixed(1)}/${item.lateral.toFixed(1)} hits ${hit}`);
    for (const [at, lateral] of corners(item)) {
      const [x, z] = road.point(at, lateral);
      assert.ok(!blocksTokyoShortcut(x, z, 0), `${item.piece} corner in a shortcut at ${at.toFixed(1)}`);
    }
  }
});

test('tokyo-homes: nothing stands on the road or its kerb, measured in the world against the centreline', () => {
  const line = [];
  for (const [from, to] of [[1200, 3900], ...windows.slice(1).map(([from, to]) => [from - 20, to + 20])]) for (let s = from; s <= to; s += 1) line.push(road.point(s, 0));
  for (const item of plan.items) {
    for (const [at, lateral] of corners(item)) {
      const [x, z] = road.point(at, lateral);
      let near = Infinity;
      for (const [cx, cz] of line) near = Math.min(near, Math.hypot(x - cx, z - cz));
      assert.ok(near >= 21.9 - .05, `${item.piece} corner ${near.toFixed(2)} m from the centreline at ${at.toFixed(1)}`);
    }
  }
});

test('tokyo-homes: every alley is open from its mouth to its end', () => {
  const index = createClashIndex();
  const lanes = plan.items.filter(item => item.piece === 'alley_lane');
  assert.equal(lanes.length, plan.alleys.length * TOKYO_ALLEY.segments);
  for (const lane of lanes) index.add(homeSlabs(lane), `lane@${lane.at.toFixed(1)}`);
  for (const item of plan.items) {
    if (item.piece === 'alley_lane') continue;
    const hit = index.clash(homeSlabs(item));
    assert.equal(hit, undefined, `${item.piece} at ${item.at.toFixed(1)}/${item.lateral.toFixed(1)} seals ${hit}`);
  }
  for (const alley of plan.alleys) {
    assert.equal(alley.from, TOKYO_ALLEY.mouth, 'the lane starts at the pavement');
    const own = lanes.filter(l => l.at === alley.at && Math.sign(l.lateral) === alley.side).map(l => Math.abs(l.lateral)).sort((a, b) => a - b);
    assert.equal(own.length, TOKYO_ALLEY.segments);
    const [x0, , x1] = TOKYO_HOME_BOUNDS.alley_lane;
    own.forEach((lateral, i) => assert.ok(Math.abs(lateral - (TOKYO_ALLEY.mouth + TOKYO_ALLEY.segment * (i + .5))) < 1e-9 && x1 - x0 > 0));
    assert.ok(homeBox('alley_lane')[4] >= TOKYO_ALLEY.clear, 'headroom over the lane');
  }
});

test('tokyo-homes: every piece sits on the street ground at all four corners, never floating', () => {
  for (const item of plan.items) {
    for (const [, lateral] of corners(item)) {
      const ground = tokyoHomeGround(lateral);
      assert.ok(item.height <= ground + 1e-9, `${item.piece} floats at ${item.at.toFixed(1)}`);
      assert.ok(ground - item.height <= .2, `${item.piece} sinks ${(ground - item.height).toFixed(3)} m at ${item.at.toFixed(1)}`);
    }
  }
});

test('tokyo-homes: varied houses, no two identical neighbours in a row, per-instance yaw and scale', () => {
  assert.ok(new Set(houses.map(h => h.piece)).size >= 3);
  const rows = new Map();
  for (const h of houses) {
    const key = `${Math.round(h.lateral > 0 ? 1 : -1)}:${Math.cos(h.yaw) > 0 ? 1 : -1}:${Math.round(h.at / 30)}`;
    rows.set(key, [...rows.get(key) ?? [], h]);
  }
  for (const row of rows.values()) {
    row.sort((a, b) => Math.abs(a.lateral) - Math.abs(b.lateral));
    for (let i = 1; i < row.length; i++) {
      if (Math.abs(row[i].at - row[i - 1].at) > 12) continue; // a different lane's row
      assert.notEqual(row[i].piece, row[i - 1].piece, `identical neighbours at ${row[i].at.toFixed(1)}`);
    }
  }
  assert.ok(new Set(houses.map(h => h.scale[0].toFixed(3))).size > houses.length / 2, 'scales vary');
  assert.ok(new Set(houses.map(h => h.yaw.toFixed(4))).size > houses.length / 2, 'yaws vary');
});

test('tokyo-homes: D and C species are listed as data, never on a lane', () => {
  const owners = { ac_unit: 'D', potted_plant: 'D', utility_pole: 'C' };
  assert.deepEqual([...new Set(plan.fixtures.map(f => f.species))].sort(), Object.keys(owners).sort());
  for (const f of plan.fixtures) assert.equal(f.owner, owners[f.species]);
  for (const f of plan.fixtures) {
    if (f.species === 'utility_pole') continue; // poles stand at the lane's kerb, 2 m off its centre
    for (const alley of plan.alleys) {
      const inside = Math.abs(f.at - alley.at) < TOKYO_HOME_BOUNDS.alley_lane[2] && Math.sign(f.lateral) === alley.side
        && Math.abs(f.lateral) > alley.from && Math.abs(f.lateral) < alley.to;
      assert.ok(!inside, `${f.species} on the lane at ${f.at.toFixed(1)}`);
    }
  }
  for (const pole of plan.fixtures.filter(f => f.species === 'utility_pole')) {
    const alley = plan.alleys.find(a => Math.abs(pole.at - a.at - 2) < 1e-9);
    assert.ok(alley && Math.abs(pole.at - alley.at) > TOKYO_HOME_BOUNDS.alley_lane[2], 'pole outside the lane width');
  }
});

test('tokyo-homes: the plan is deterministic and computed once', () => {
  assert.equal(tokyoHomesPlan(), plan);
});

test('three residential lanes have a grounded outdoor unit and plant clear of the lane and houses', () => {
  const lanes = [[1461, 1], [1903, -1], [2277, 1]];
  const vendors = tokyoYataiPlan(), fallback = tokyoVendorFallbackPlan();
  const index = createClashIndex();
  for (const item of plan.items) index.add(homeSlabs(item), item.piece);
  for (const pole of tokyoResidentialPoles()) index.add(tokyoInfraSlabs(pole), pole.piece);
  for (const [at, side] of lanes) {
    for (const node of ['ac_unit', 'potted_plant']) {
      const matches = vendors.filter(item => item.node === node && Math.abs(item.at - at) < 12
        && Math.sign(item.lateral) === side && Math.abs(item.lateral) >= 22);
      assert.equal(matches.length, 1, `${node} at residential lane ${at}/${side}`);
      const [item] = matches;
      assert.ok(plan.fixtures.some(point => point.species === node && point.at === item.at && point.lateral === item.lateral));
      const [x0, y0, z0, x1, , z1] = TOKYO_YATAI_BOXES[node][0];
      const ground = Math.min(...[[x0, z0], [x1, z0], [x0, z1], [x1, z1]]
        .map(([x, z]) => tokyoHomeGround(homeCorner(item, x, z)[1])));
      assert.ok(Math.abs(item.height + y0 - ground) < 1e-9);
      const slabs = placedSlabs(item, TOKYO_YATAI_BOXES[node]);
      assert.equal(index.clash(slabs), undefined, `${node} at ${at} leaves the lane open`);
      index.add(slabs, node);
      assert.equal(fallback.includes(item), node === 'potted_plant');
    }
  }
});

test('residential poles sit beside the open lane and their wires stay above nearby roofs', () => {
  const poles = tokyoResidentialPoles(), index = createClashIndex();
  for (const item of plan.items) index.add(homeSlabs(item), item.piece);
  for (const item of tokyoLayout()) index.add(placedSlabs(item, footprintBoxes(item.piece)), item.piece);
  for (const item of tokyoStreetInfraPlan()) index.add(tokyoInfraSlabs(item), item.piece);
  for (const slabs of tokyoStreamedSlabs(RACE_TRACKS.tokyo.length)) index.add(slabs, 'street props');
  for (const pole of poles) {
    assert.ok(plan.fixtures.some(point => point.species === pole.piece && point.at === pole.at && point.lateral === pole.lateral));
    assert.equal(index.clash(tokyoInfraSlabs(pole)), undefined);
    assert.ok(!blocksTokyoShortcut(...road.point(pole.at, pole.lateral), 2));
    assert.equal(pole.height, tokyoHomeGround(Math.abs(pole.lateral) + TOKYO_INFRA_BOXES.utility_pole[0][5]));
  }
  const runs = tokyoInfraCables([], poles);
  assert.equal(runs.length, 4);
  const roof = Math.max(...plan.items.filter(item => item.lateral < 0 && Math.abs(item.at - 1905) < 13)
    .flatMap(homeSlabs).map(slab => slab.y1));
  for (const run of runs) assert.ok(run.every(([, y]) => y > roof + .5));
});
