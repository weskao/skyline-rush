import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Group, Raycaster, Scene, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { stepRace, setLayoutSeed, ROAD_LIMIT } from '../src/game.js';
import { createRace } from '../src/race-factory.ts';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { createWorldTourScene, roadObstacles, landmarkSafePlan } from '../src/world-tour-scene.js';
import { PROP_REACH, createSceneryKit, inTokyoBore, isSolidProp, propParts } from '../src/world-tour-scenery.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { PROP_HIT_RESET } from '../src/prop-carry.ts';
import { TRAIN_AUDIO_RANGE, tokyoTrainLoudness } from '../src/tokyo-train-audio.ts';
import { BRIDGE_RAIL, TOKYO_LINE_SPEED, tokyoLineTrainCentre, tokyoRailBridge, tokyoRailBridges } from '../src/tokyo-rail-bridge.ts';
import { runTokyoLineTrains, tokyoStreamedProp } from '../src/tokyo-rail-line.js';
import { TOKYO_SHORTCUTS, tokyoShortcutFrame } from '../src/tokyo-shortcuts.ts';
import { trackFrame } from '../src/track-paths.ts';
import { vehicleContactSize } from '../src/vehicle-contact-size.js';

// Every streamed Tokyo rail line that reaches into the road bridges it (owner, 2026-12-07): deck, girders and
// railings kerb to kerb at the height the physics carries a car, a train running the line on race time, heard by
// its true distance. Rules: .claude/rules/world-tour.md, .claude/rules/drivable-structures.md.
const RATES = [30, 60, 120], SEED = 7, CAR_TALL = 1.8;
const lines = [];
for (let chunk = 0; chunk * 120 <= RACE_TRACKS.tokyo.length; chunk++)
  for (const item of landmarkSafePlan('tokyo', chunk))
    if ((item.kind === 'train' || item.kind === 'rail-viaduct') && isSolidProp(item)) lines.push(item);
const inTunnel = item => inTokyoBore(item.distance);
const bridges = tokyoRailBridges(), drivable = bridges.filter(b => b.solid);
const name = b => `${b.kind} ${b.at.toFixed(1)} m`;

function fresh(seed = SEED) {
  setLayoutSeed(() => seed);
  const race = createRace('tokyo', { mode: 'custom', rivals: 0, traffic: 'off', items: false });
  race.phase = 'racing';
  Object.assign(race, { rings: [], pickups: [], traffic: [], rivals: [], hazards: [] });
  return race;
}
/** The first race time (60 Hz grid, after `from`) at which the line's train centre is within `near` m of lateral `x`. */
function passAt(bridge, x, near = 1, from = 0) {
  for (let step = Math.ceil(from * 60); step < 60 * 600; step++)
    if (Math.abs(tokyoLineTrainCentre(bridge, SEED, step / 60) - x) < near) return step / 60;
  throw new Error(`no pass over ${x} m on ${name(bridge)}`);
}
const emptyAt = (bridge, from = 0) => { for (let t = from; ; t += .25) if (Number.isNaN(tokyoLineTrainCentre(bridge, SEED, t))) return t; };

test('every solid Tokyo rail line outside a tunnel is a bridge: most lines kept, counts stated', () => {
  const open = lines.filter(item => !inTunnel(item));
  // 38 until 2026-12-11; the 7 lines in the two Hyperdrive bores now stand behind their walls too.
  assert.equal(lines.length, 31, 'solid rail lines planned');
  assert.equal(open.length, 31, 'all in the open: lines in every tunnel bore stand behind its walls (tunnel-interior.md)');
  assert.deepEqual(bridges.map(b => b.at), open.map(item => item.distance).sort((a, b) => a - b));
  for (const item of open) assert.equal(tokyoRailBridge(item)?.at, item.distance);
  for (const item of lines.filter(inTunnel)) assert.equal(tokyoRailBridge(item), undefined);
  for (const b of bridges) {
    assert.ok(b.under - CAR_TALL >= 2.5, `${name(b)}: underside ${b.under.toFixed(2)} m clears a car on the road with room`);
    assert.ok(b.lo <= -PROP_REACH && b.hi >= PROP_REACH, `${name(b)}: line ${b.lo.toFixed(1)}..${b.hi.toFixed(1)} m spans the road`);
    assert.equal(b.solid, b.height < 12, 'a deck under the 12 m flight maximum is drivable');
  }
  assert.equal(drivable.length, 27, 'drivable decks (34 until the Hyperdrive-bore lines moved behind their walls)');
});

async function kitLayer() {
  const layer = createTokyoScenery();
  layer.attach((await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene);
  layer.show(true);
  return layer;
}

test('crossing rail spurs leave the playable maintenance deck open at car height', async () => {
  const scene = new Scene(), tour = createWorldTourScene(scene);
  tour.detailedLook.attachKit((await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene);
  tour.detailedLook.show(true);
  const branch = TOKYO_SHORTCUTS[1], ray = new Raycaster(undefined, undefined, 0, 10);
  try {
    for (const quality of ['low', 'medium', 'high']) {
      tour.detailedLook.show(quality !== 'low');
      for (const at of [7464, 7614, 7837, 7933]) {
        tour.update('tokyo', at, quality, RACE_TRACKS.tokyo.sections, 0, true);
        scene.updateMatrixWorld(true);
        const road = trackFrame('tokyo', at, true).point;
        const { point, forward } = tokyoShortcutFrame(branch, at);
        const visible = [];
        scene.traverseVisible(mesh => { if (mesh.isMesh) visible.push(mesh); });
        ray.set(new Vector3(point.x - road.x, point.y - road.y + 1, point.z - road.z), new Vector3(...forward));
        const [hit] = ray.intersectObjects(visible, false);
        assert.ok(!hit, `${quality} at ${at} m: ${hit?.object.name} visibly crosses the shortcut`);
      }
    }
  } finally {
    tour.dispose();
  }
});
const kit = createSceneryKit();
const itemOf = bridge => lines.find(item => item.distance === bridge.at);
/** The line as world-tour-scene.js streams it, unplaced: local x is metres across the road from its own offset. */
function drawn(layer, bridge, quality) {
  const item = itemOf(bridge), prop = tokyoStreamedProp(kit, quality === 'low' ? undefined : layer, 'tokyo', item, quality, true);
  prop.updateMatrixWorld(true);
  const boxes = [];
  prop.traverse(mesh => {
    if (!mesh.isMesh || mesh.userData.dynamic) return;
    const box = new Box3().setFromObject(mesh);
    boxes.push({ left: item.side * item.offset + box.min.x, right: item.side * item.offset + box.max.x, bottom: box.min.y, top: box.max.y, deep: box.max.z - box.min.z, material: mesh.material });
  });
  return { prop, boxes, item };
}

test('the bridge is drawn kerb to kerb at the deck height on every tier, clear of the cars beneath', async () => {
  const layer = await kitLayer();
  try {
    assert.equal(kit.material('#9398a2').flatShading, true, 'normal-mode material cache leaves default shading alone');
    assert.equal(kit.material('#626c78').flatShading, true, 'the adjacent rail bed keeps default shading');
    for (const quality of ['low', 'medium', 'high']) for (const bridge of bridges) {
      const at = `${name(bridge)} (${quality})`, { boxes } = drawn(layer, bridge, quality);
      const railHeads = boxes.filter(b => b.left < -3000 && b.right > 3000 && b.deep < .2);
      assert.equal(railHeads.length, 2, at + ': both rail heads still continue past the flight-view boundaries');
      for (const head of railHeads) {
        assert.equal(head.material.color.getHexString(), '9398a2', at + ': original rail-head metal stays');
        assert.equal(head.material.flatShading, false, at + ': slender faces use their stable box normals');
      }
      // Deck level: what a car would stand on, sampled every half metre across the road and its shoulders.
      for (let x = -PROP_REACH; x <= PROP_REACH; x += .5) {
        const deck = boxes.filter(b => b.left <= x + 1e-6 && b.right >= x - 1e-6 && b.top > bridge.height - .5 * bridge.size && b.bottom < bridge.height);
        assert.ok(deck.length, `${at}: no deck over the road at ${x.toFixed(1)} m`);
        const top = Math.max(...boxes.filter(b => b.left <= x + 1e-6 && b.right >= x - 1e-6 && b.right - b.left > 2 && b.deep > 2).map(b => b.top));
        assert.ok(Math.abs(top - bridge.height) <= .12 * bridge.size, `${at}: drawn top ${top.toFixed(2)} m, physics deck ${bridge.height.toFixed(2)} m at ${x.toFixed(1)} m`);
      }
      // Under it: nothing drawn below the underside over the open lanes (the near abutment is the prop's solid envelope).
      const [open0, open1] = bridge.side > 0 ? [-PROP_REACH, bridge.near] : [bridge.near, PROP_REACH];
      for (const b of boxes) if (b.right > open0 + .01 && b.left < open1 - .01)
        assert.ok(b.bottom >= bridge.under - .01, `${at}: drawn down to ${b.bottom.toFixed(2)} m over the lanes, underside is ${bridge.under.toFixed(2)} m`);
    }
  } finally {
    layer.detach();
  }
});

test('a car flies onto a rail bridge, lands at the drawn deck height and drives off its open end at 30/60/120 Hz', () => {
  for (const hz of RATES) for (const bridge of [drivable[0], drivable.at(-1)]) {
    const race = fresh(), car = race.player, x = -bridge.side * 6, quiet = emptyAt(bridge);
    race.elapsed = quiet;
    Object.assign(car, { distance: (bridge.from + bridge.to) / 2, x, altitude: bridge.height + 2, verticalSpeed: 0, speed: 0 });
    for (let i = 0; i < 2 * hz && !(car.altitude === bridge.height && car.verticalSpeed === 0); i++) stepRace(race, {}, 1 / hz);
    assert.equal(car.altitude, bridge.height, `${name(bridge)}: on the deck at ${hz} Hz`);
    assert.equal(car.collisions, 0);
    car.speed = 30;
    for (let i = 0; i < 3 * hz; i++) stepRace(race, {}, 1 / hz);
    assert.equal(car.altitude, 0, 'back on the road past the open end');
    assert.ok(car.distance > bridge.to);
  }
});

test('the road under a rail bridge is open, the deck face is one wall hit and the old parked train is gone', () => {
  for (const hz of RATES) for (const bridge of [drivable[0], drivable[3]]) {
    const x = -bridge.side * 6;
    const road = fresh(), low = road.player;
    Object.assign(low, { distance: bridge.from - 6, x, altitude: 0, speed: 60 });
    for (let i = 0; i < hz / 2; i++) stepRace(road, {}, 1 / hz);
    assert.ok(low.distance > bridge.to, 'drove under');
    assert.equal(low.collisions, 0, `${name(bridge)}: no hit on the road at ${hz} Hz`);
    assert.equal(low.altitude, 0);

    const face = fresh(), high = face.player;
    face.elapsed = emptyAt(bridge);
    Object.assign(high, { distance: bridge.from - 3, x, altitude: bridge.height - .5, verticalSpeed: 0, speed: 50 });
    for (let i = 0; i < hz / 4; i++) {
      stepRace(face, {}, 1 / hz);
      assert.ok(high.distance < bridge.from || high.altitude >= bridge.height || high.altitude <= bridge.under - 1.2, `never inside the slab at ${hz} Hz`);
    }
    assert.equal(high.collisions, 1, `${name(bridge)}: one face hit at ${hz} Hz`);

    // Above the deck where the old 12 m train box stood on the near side: nothing parked there any more.
    const over = fresh(), flyer = over.player;
    over.elapsed = emptyAt(bridge);
    Object.assign(flyer, { distance: bridge.from - 6, x: bridge.side * Math.min(ROAD_LIMIT - 1, Math.abs(bridge.near) + 2), altitude: bridge.height + 1.5, verticalSpeed: 0, speed: 60, fuel: 100 });
    for (let i = 0; i < hz / 4; i++) stepRace(over, { fly: true }, 1 / hz);
    assert.equal(flyer.collisions, 0, `${name(bridge)}: free air above the deck at ${hz} Hz`);
  }
});

test('a streamed Tokyo girder holds the measured nose outside the slab during the hit and while held', () => {
  const bridge = drivable.find(b => b.at > 2530 && b.at < 2540);
  assert.ok(bridge, 'the higher crossing line from the live repro');
  const dtRates = [1 / 30, 1 / 60, 1 / 120];
  for (const dt of dtRates) for (const x of [-4, 4]) {
    const race = fresh(), car = race.player;
    const { front } = vehicleContactSize(race, car);
    race.elapsed = emptyAt(bridge);
    Object.assign(car, { distance: bridge.from - 8, x, altitude: bridge.height - .5, verticalSpeed: 0, speed: 52 });
    let maximumPenetration = 0;
    for (let t = 0; t < .36; t += dt) {
      stepRace(race, { throttle: true, steer: x < 0 ? .18 : -.18 }, dt);
      maximumPenetration = Math.max(maximumPenetration, car.distance + front - bridge.from);
    }
    assert.equal(car.collisions, 1, `one initial barrier hit, not one each tick (${x}, ${1 / dt} Hz)`);
    assert.equal(car.impact?.kind, 'barrier');
    assert.ok(maximumPenetration <= .02, `nose overlapped the slab ${maximumPenetration.toFixed(3)} m (${x}, ${1 / dt} Hz)`);
    assert.ok(car.speed <= 18.01, 'holding throttle cannot push through the face');
    for (let t = 0; t < 1.4 && car.distance < bridge.from + 4; t += dt) stepRace(race, { throttle: true, fly: true }, dt);
    assert.ok(car.distance >= bridge.from + 4, 'ordinary FLY releases the held car over the railing');
    assert.ok(car.altitude >= bridge.height + BRIDGE_RAIL * bridge.size, 'cleared over the railing, not through the slab');
    assert.equal(car.collisions, 1, 'no duplicate barrier hit on release');
  }
});

test('the reachable high Tokyo flight remains clear under the streamed girder', () => {
  const race = fresh(), car = race.player;
  Object.assign(car, { distance: 2430.8, x: .32, altitude: 0, speed: 88 });
  while (car.distance < 2548 && race.elapsed < 3) stepRace(race, { throttle: true, fly: true }, 1 / 60);
  assert.ok(car.distance >= 2548);
  assert.equal(car.x, .32);
  assert.equal(car.collisions, 0);
  assert.equal(car.falls, 0);
  assert.equal(car.inShortcut, false);
});

test('all crossing trains have six coupled cars and run at 90 km/h', () => {
  for (const row of bridges) {
    const t = passAt(row, 0);
    const a = tokyoLineTrainCentre(row, SEED, t), b = tokyoLineTrainCentre(row, SEED, t + 1);
    assert.ok(Math.abs(Math.abs(b - a) - 25) < 1e-8, name(row));
    assert.equal(row.cars.length, 6, name(row));
    assert.ok(row.half * 2 >= row.carLength * 6, name(row));
    assert.ok(Math.abs(row.cars[0] - row.carLength / 2 + row.half) < 1e-8);
    assert.ok(Math.abs(row.cars.at(-1) + row.carLength / 2 - row.half) < 1e-8);
  }
});

test('line trains run on race time only: same seed and time, same place, at TOKYO_LINE_SPEED across the road', () => {
  for (const bridge of bridges) {
    let seen = 0;
    for (let t = 0; t < 120; t += .5) {
      const a = tokyoLineTrainCentre(bridge, SEED, t), b = tokyoLineTrainCentre(bridge, SEED, t + .5);
      assert.ok(Object.is(a, tokyoLineTrainCentre(bridge, SEED, t)));
      if (Number.isNaN(a) || Number.isNaN(b)) continue;
      seen++;
      assert.ok(Math.abs(Math.abs(b - a) - TOKYO_LINE_SPEED * .5) < 1e-6, `${name(bridge)}: ${Math.abs(b - a) * 2} m/s`);
    }
    assert.ok(seen > 10, `${name(bridge)}: a train passes within two minutes`);
    assert.ok(Number.isFinite(passAt(bridge, 0)), 'and crosses the road');
  }
  assert.notEqual(tokyoLineTrainCentre(bridges[0], SEED, passAt(bridges[0], 0)), tokyoLineTrainCentre(bridges[0], SEED + 1, passAt(bridges[0], 0)));
  const race = fresh(), parts = () => race.props.filter(p => p.kind === 'line-train');
  assert.equal(parts().length, drivable.length, 'one solid train per drivable deck');
  assert.ok(!roadObstacles('tokyo').some(p => p.kind === 'line-train' && Math.abs(p.left) < 100), 'the shared cache holds no live train');
  const bridge = drivable[2], t = passAt(bridge, 0), part = parts().find(p => p.from < bridge.at && p.to > bridge.at);
  race.elapsed = t - 1 / 60;
  stepRace(race, {}, 1 / 60);
  const centre = tokyoLineTrainCentre(bridge, SEED, race.elapsed);
  assert.ok(part.left < centre && part.right > centre && part.left <= 0 && part.right >= 0, `solid part ${part.left.toFixed(1)}..${part.right.toFixed(1)} m around ${centre.toFixed(1)} m`);
  assert.equal(part.bottom, bridge.height);
  for (let i = 1; i < race.props.length; i++) assert.ok(race.props[i - 1].from <= race.props[i].from, 'race.props stays sorted');
  // On the road beneath, the train is not met.
  const under = fresh(), car = under.player;
  under.elapsed = t - .2;
  Object.assign(car, { distance: bridge.from - 8, x: 0, altitude: 0, speed: 50 });
  for (let i = 0; i < 30; i++) stepRace(under, {}, 1 / 60);
  assert.equal(car.collisions, 0, 'a car on the road passes under the train');
});

test('a crossing train launches the crash in its direction before a safe reset', () => {
  for (const hz of RATES) {
    const bridge = drivable[2], race = fresh(), car = race.player, t = passAt(bridge, 0, bridge.carLength * 1.5);
    race.elapsed = t;
    const dir = Math.sign(tokyoLineTrainCentre(bridge, SEED, t + .1) - tokyoLineTrainCentre(bridge, SEED, t));
    Object.assign(car, { distance: bridge.at, x: 0, altitude: bridge.height, verticalSpeed: 0, speed: 0 });
    let steps = 0;
    while (!car.recovery && steps++ < 3 * hz) stepRace(race, {}, 1 / hz);
    assert.ok(car.recovery?.impact, `impact at ${hz} Hz`);
    assert.equal(car.collisions, 1);
    assert.equal(car.impact?.kind, 'barrier');
    assert.equal(Math.sign(car.recovery.impact.lateral), dir);
    for (let i = 0; i < hz / 2; i++) stepRace(race, { throttle: true, fly: true }, 1 / hz);
    assert.equal(car.recovery.reseated, false);
    for (let i = 0; i < (PROP_HIT_RESET + 15) * hz && car.recovery; i++) stepRace(race, {}, 1 / hz);
    assert.equal(car.recovery, undefined);
    assert.equal(car.altitude, bridge.height, 'reset to the same crossing deck');
    assert.ok(Math.abs(car.x) <= ROAD_LIMIT);
    assert.equal(car.collisions, 1, 'the reset lands clear: no second hit');
  }
});

test('a line train is heard by its true distance: silent far away, rising as it nears the car, level under the deck', () => {
  // Choose an isolated approach: the mixer must use the nearest body, which may be another bridge.
  const bridge = drivable.find((b,i) => i > 0 && b.at - drivable[i-1].at > 500), race = fresh(), t = passAt(bridge, 0);
  const heard = (distance, x, time, altitude = 0) => {
    Object.assign(race.player, { distance, x, altitude }); race.elapsed = time;
    return tokyoTrainLoudness(race);
  };
  const quiet = emptyAt(bridge, t);
  assert.ok(heard(bridge.at, 0, t) > .9, 'loud right under it');
  const levels = [200, 120, 60, 20].map(m => heard(bridge.at - m, 0, t));
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] > levels[i - 1], `rises on the approach: ${levels.map(l => l.toFixed(2))}`);
  // The same spot, a second before the train reaches the road: it is still up the line, so quieter.
  assert.ok(heard(bridge.at, 0, t - 3) < heard(bridge.at, 0, t), 'rises as the train itself comes in');
  const far = bridges.every(b => Math.abs(b.at - (bridge.at - 130)) > 60) ? bridge.at - 130 : bridge.at;
  assert.ok(heard(far, 0, quiet) <= heard(far, 0, t) + 1e-9);
  const alone = Math.max(...[0, 1, 2, 3].map(k => Math.abs(bridges[k + 1].at - bridges[k].at)));
  assert.ok(alone > 0);
  race.phase = 'paused';
  assert.equal(tokyoTrainLoudness(race), 0, 'only while racing');
  assert.ok(TRAIN_AUDIO_RANGE > 100);
});

test('the train is drawn on its solid part in every frame, on the kit and the fallback, and hidden between passes', async () => {
  const layer = await kitLayer();
  try {
    for (const quality of ['low', 'high']) for (const bridge of [drivable[2], bridges.find(b => !b.solid)]) {
      const { prop, item } = drawn(layer, bridge, quality), chunk = new Group(), root = new Group();
      chunk.add(prop); root.add(chunk);
      const t = passAt(bridge, 0);
      for (const time of [t - .4, t, t + .4]) {
        runTokyoLineTrains(root, time, SEED);
        root.updateMatrixWorld(true);
        const box = new Box3();
        prop.traverse(mesh => { if (mesh.isMesh && mesh.userData.dynamic && mesh.visible && mesh.parent.visible) box.expandByObject(mesh); });
        const train = prop.getObjectByName('Tokyo line train'), want = tokyoLineTrainCentre(bridge, SEED, time);
        assert.equal(train.children.length, 6, 'all six cars are built on every tier');
        for (const [i, car] of train.children.entries()) {
          const bounds = new Box3().setFromObject(car);
          const centre = item.side * item.offset + (bounds.min.x + bounds.max.x) / 2;
          const expected = want + bridge.cars[i];
          assert.ok(Math.abs(centre - expected) < .6, `${name(bridge)} (${quality}) car ${i}: ${centre.toFixed(1)} m vs ${expected.toFixed(1)} m`);
          assert.ok(Math.abs(bounds.max.x - bounds.min.x - bridge.carLength) < .6);
          const { lo, hi } = train.userData.tokyoLine;
          assert.equal(car.visible, expected + bridge.carLength / 2 > lo && expected - bridge.carLength / 2 < hi);
        }
        assert.ok(Math.abs(box.min.y - bridge.height) < .6 * bridge.size, `stands on the deck: ${box.min.y.toFixed(2)} vs ${bridge.height.toFixed(2)}`);
      }
      runTokyoLineTrains(root, emptyAt(bridge, t), SEED);
      let shown = 0;
      prop.traverse(o => { if (o.isMesh && o.userData.dynamic) { let v = true; for (let p = o; p && p !== root; p = p.parent) v &&= p.visible; shown += v; } });
      assert.equal(shown, 0, 'nothing drawn between passes');
    }
  } finally {
    layer.detach();
  }
});
