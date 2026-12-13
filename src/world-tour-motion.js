import * as THREE from 'three';
import { RACE_TRACKS } from './game.js';
import { BEACON, SPRAY, skylinePulse } from './world-tour-details.js';
import { TOKYO_RAIL_LINE, TOKYO_TRAIN, TOKYO_TRAIN_HALF_WIDTH, tokyoRailLateral, tokyoRailSlope, tokyoTrainParts } from './tokyo-layout.ts';
import { tokyoTrainShift } from './tokyo-train-motion.ts';
import { cube } from './world-tour-tunnels.js';
import { runTokyoLineTrains } from './tokyo-rail-line.js';
import { createTokyoRailContinuation } from './tokyo-rail-continuation.ts';
import { createTokyoStreetInfra } from './tokyo-street-infra.ts';
import { createTokyoBackgroundTraffic } from './tokyo-background-traffic.ts';
import { createTokyoShopFallback } from './tokyo-shop-fallback.ts';
import { createTokyoRoadSigns } from './tokyo-road-signs.ts';
import { createTokyoRoadSafety } from './tokyo-road-safety.ts';
import { createAlpineRackTrain } from './alpine-rack-train.ts';

const DECK_TRAIN_RANGE = 1500; // past the widest streamed scenery window (High: 3 chunks back, 10 ahead)

// One moving background piece per World Tour road (11C): far from the road, posed by
// time alone, never batched or collided with. Models come from the shared scenery kit.
export const MOTION_KINDS = Object.freeze({
  taipei: 'drone', tokyo: 'train', alpine: 'train', coastal: 'ship', cosmic: 'drone',
});
const wrap = (value, span) => ((value % span) + span) % span;

// Trains run past the player on a parallel line, ships drift offshore, drones loop beside
// one kerb (anything over the road would have to be solid). Only `distance` and the
// model-local bob/yaw change with time, so placement can step along the road frame.
// `out` lets the frame loop reuse one object instead of allocating a pose per frame.
export function motionPose(trackId, distance, time, out = {}, endless = false) {
  const kind = MOTION_KINDS[trackId], length = RACE_TRACKS[trackId].length;
  const train = kind === 'train', ship = kind === 'ship';
  const along = train ? 300 - wrap(time * 32, 700) : ship ? 320 + Math.sin(time * .05) * 90 : 90 + Math.sin(time * .35) * 45;
  out.kind = kind; out.distance = Math.max(0,endless?distance+along:Math.min(length,distance+along));
  out.side = ship || (!train && trackId === 'cosmic') ? 1 : -1;
  out.offset = train ? 80 : ship ? 170 : 40;
  out.altitude = train || ship ? 0 : 8 + Math.sin(time * 1.3);
  out.yaw = train ? Math.PI / 2 : ship ? 0 : time * .35;
  return out;
}

const STEP = 12;
export function createWorldTourMotion(kit, parent, sceneryLayer, vehicles) {
  // Shares the scenery layer's offset without counting as one of its streamed chunks.
  const layer = new THREE.Group(); layer.name = 'World Tour moving background'; parent.add(layer);
  // Tokyo's signals, poles, shelters and kerb pieces: on this layer for its offset, every tier, its own GLB or boxes.
  const infra = createTokyoStreetInfra(kit.material); layer.add(infra.root);
  const signs = createTokyoRoadSigns(); layer.add(signs.root);
  const safety = createTokyoRoadSafety(); layer.add(safety.root);
  const traffic = createTokyoBackgroundTraffic(layer, vehicles);
  const shopFallback = createTokyoShopFallback(layer);
  const pieces = new Map(), next = new THREE.Vector3(), pose = {}, glow = {};
  // The detail kit's shared beacon/spray glows: one colour write each per frame animates every copy.
  const glows = [['beacon', BEACON], ['spray', SPRAY]].map(([name, hex]) => {
    const material = kit.material(hex, true); material.userData.pulse = name;
    return { name, material, base: new THREE.Color(hex) };
  });
  // Built once per kind and reused; userData.dynamic keeps the static batcher away.
  function piece(kind) {
    if (!pieces.has(kind)) {
      const root = new THREE.Group(); root.name = 'motion:' + kind;
      const model = kit.build('', kind); model.traverse(o => { o.userData.dynamic = true; });
      root.add(model); layer.add(root);
      pieces.set(kind, { kind, root, model, id: '', step: -1, marine: false, base: new THREE.Vector3(), dir: new THREE.Vector3() });
    }
    return pieces.get(kind);
  }
  // Tokyo's deck train on the fallback tier: solid (race.props), so it is drawn on every tier and in reduced motion at
  // its solid parts' stations for this race time (drivable-structures.md); the detailed kit draws its own.
  const deckTrain = new THREE.Group(); deckTrain.name = 'Tokyo deck train'; deckTrain.visible = false; layer.add(deckTrain);
  const deckParts = tokyoTrainParts().map(part => {
    const car = new THREE.Group(), box = new THREE.Mesh(cube, kit.material('#657687'));
    box.name = 'deck train'; box.userData.dynamic = true;
    box.position.set(0, (part.top + part.bottom) / 2, 0); box.scale.set(TOKYO_TRAIN_HALF_WIDTH * 2, part.top - part.bottom, part.to - part.from);
    car.add(box); deckTrain.add(car);
    return { car, at: (part.from + part.to) / 2 };
  });
  let deckShift = NaN, rails, alpineTrain;
  function runDeckTrain(distance, time, seed) {
    const shift = tokyoTrainShift(seed, time);
    // Only during a pass and while its chunks would stream: no draws for a train kilometres away or between passes.
    deckTrain.visible = Math.abs(TOKYO_TRAIN.at + shift - distance) < DECK_TRAIN_RANGE;
    if (!deckTrain.visible || shift === deckShift) return;
    deckShift = shift;
    for (const { car, at } of deckParts) {
      const station = at + shift;
      car.visible = station >= TOKYO_RAIL_LINE.from && station <= TOKYO_RAIL_LINE.to; // off the line it is not solid either
      if (car.visible) kit.place(car, 'tokyo', station, tokyoRailLateral(station), 0).rotateY(-Math.atan(tokyoRailSlope(station)));
    }
  }
  return {
    infra, traffic, shopFallback, parkAlpineTrain() { alpineTrain?.park(); },
    dispose() { alpineTrain?.dispose(); rails?.dispose(); infra.dispose(); signs.dispose(); safety.dispose(); shopFallback.dispose(); },
    update(id, distance, quality, time, reducedMotion, endless = false, detailed = false, seed = 0, hasShopKit = false) {
      if (reducedMotion) glow.beacon = glow.spray = 1; else skylinePulse(time, glow);
      for (const g of glows) g.material.color.copy(g.base).multiplyScalar(glow[g.name]);
      layer.position.copy(sceneryLayer.position);
      if (id === 'tokyo' && !endless && !detailed) runDeckTrain(distance, time, seed); else deckTrain.visible = false;
      if (id === 'tokyo' && !endless) {
        if (!rails) { rails = createTokyoRailContinuation(); layer.add(rails.root); }
        rails.root.visible = true; rails.showMainRails(!detailed);
        runTokyoLineTrains(sceneryLayer, time, seed);
      } else if (rails) rails.root.visible = false;
      kit.coastalBreeze.value=id==='coastal'&&!endless&&!reducedMotion&&quality!=='low'&&Number.isFinite(time)
        ? Math.max(0,time) : 0;
      infra.update(id, distance, quality, endless, reducedMotion, time);
      signs.root.visible = id === 'tokyo' && !endless;
      if (signs.root.visible) signs.update(distance, quality);
      safety.update(id, distance, quality, endless);
      traffic.update(id, distance, endless);
      shopFallback.update(id === 'tokyo' && !endless && (!detailed || !hasShopKit), distance, time, reducedMotion);
      const alpineRack = id === 'alpine' && !endless;
      if (alpineRack && quality !== 'low') {
        alpineTrain ??= createAlpineRackTrain(layer);
        alpineTrain.update(distance,time,reducedMotion);
      } else alpineTrain?.park();
      const kind = quality === 'low' || detailed || alpineRack ? null : MOTION_KINDS[id];
      for (const p of pieces.values()) p.root.visible = p.kind === kind;
      if (!kind) return;
      motionPose(id, distance, reducedMotion ? 0 : time, pose, endless); const p = piece(kind);
      // Sample the road frame only when the piece crosses a 12 m step (no trig per frame).
      const step = Math.floor(pose.distance / STEP) * STEP;
      const marine = kind === 'ship' && !endless;
      if (p.id !== id || p.step !== step || p.marine !== marine) {
        const authoredWater = kind !== 'ship' || marine;
        kit.place(p.root, id, step + STEP, pose.side * pose.offset, 0, authoredWater); next.copy(p.root.position);
        kit.place(p.root, id, step, pose.side * pose.offset, 0, authoredWater);
        p.base.copy(p.root.position); p.dir.subVectors(next, p.base).divideScalar(STEP); p.id = id; p.step = step; p.marine = marine;
      }
      p.root.position.copy(p.base).addScaledVector(p.dir, pose.distance - step);
      p.model.position.y = pose.altitude; p.model.rotation.y = pose.yaw;
    },
  };
}
