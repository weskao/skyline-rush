// Draws a streamed Tokyo rail line as tokyo-rail-bridge.ts describes it: the prop's own span, its run-on spans, the
// bridge over the road between them and the train that runs the line on race time. One builder for the kit tiers
// and the fallback (.claude/rules/prop-reuse.md); the train's meshes are `dynamic`, so a chunk never bakes them.
import * as THREE from 'three';
import { BRIDGE_DEPTH, BRIDGE_RAIL, tokyoLineTrainCentre, tokyoRailBridge, tokyoRailBridges } from './tokyo-rail-bridge.ts';
import { tokyoRunOn, tokyoShortcutBlocksRail } from './tokyo-clearance.ts';
import { PROP_REACH, propParts } from './world-tour-scenery.js';
import { cube } from './world-tour-tunnels.js';
import { TOKYO_RAIL_DRAW_REACH } from './tokyo-rail-continuation.ts';

const SLAB = .5, LIGHT_EVERY = 4.5;
const box = (kit, hex, x, y, z, w, h, d, glow = false, stableNormals = false) => {
  const mesh = new THREE.Mesh(cube, kit.material(hex, glow, false, false, stableNormals));
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  return mesh;
};
// Size-1 depth of the line along the road (the solid envelope's z range).
const depthOf = kind => { const parts = propParts(kind), lo = Math.min(...parts.map(b => b.min.z)), hi = Math.max(...parts.map(b => b.max.z)); return [(lo + hi) / 2, hi - lo]; };

/** The bridge from the prop's road-side edge to the far kerb, in the prop's size-1 units: slab, girders, parapets, lights. */
function bridgeOver(kit, row, item, across) {
  const out = [], { side, size } = item, deck = row.height / size, [zc, depth] = depthOf(item.kind);
  const x0 = (row.near - side * item.offset) / size, x1 = (-side * PROP_REACH - side * item.offset) / size;
  const mid = (x0 + x1) / 2, long = Math.abs(x1 - x0);
  out.push(box(kit, '#626c78', mid, deck - SLAB / 2, zc, long, SLAB, depth));
  for (const edge of [-1, 1]) {
    out.push(box(kit, '#465977', mid, deck - SLAB - (BRIDGE_DEPTH - SLAB) / 2, zc + edge * (depth / 2 - .35), long, BRIDGE_DEPTH - SLAB, .5));
    out.push(box(kit, '#737f94', mid, deck + BRIDGE_RAIL / 2, zc + edge * (depth / 2 - .1), long, BRIDGE_RAIL, .2));
  }
  const lights = Math.max(1, Math.round(long * size / LIGHT_EVERY));
  for (let i = 0; i < lights; i++) out.push(box(kit, '#ffd9a0', Math.min(x0, x1) + (i + .5) * long / lights, deck - BRIDGE_DEPTH + .07, zc, .5, .12, 1.4, true));
  // No line past the far kerb (a building stands there): the bridge lands on its own abutment.
  const pier = x1 - side * .75;
  if (!across && !tokyoShortcutBlocksRail(item, [[pier - .75, 0, zc - depth / 2, pier + .75, deck, zc + depth / 2]]))
    out.push(box(kit, '#747a81', pier, deck / 2, zc, 1.5, deck, depth));
  return out;
}

/** A raised ground line keeps its deck but opens the shortcut underneath its approach bed. */
function shortcutSpan(kit, row, item, shift) {
  const deck = row.height / item.size, [zc, depth] = depthOf(item.kind);
  const half = item.kind === 'train' ? 19 : 13, soffit = deck - BRIDGE_DEPTH;
  const blocked = (lo, hi) => tokyoShortcutBlocksRail(item, [[lo, 0, zc - depth / 2, hi, soffit, zc + depth / 2]]);
  if (!blocked(shift - half, shift + half)) return null;
  const parts = [box(kit, '#626c78', shift, deck - BRIDGE_DEPTH / 2, zc, half * 2, BRIDGE_DEPTH, depth)];
  if (item.kind === 'rail-viaduct') {
    for (const pier of kit.build('tokyo', item.kind, 1).children.slice(0, 3)) {
      pier.position.x += shift;
      const x = pier.position.x;
      if (!blocked(x - 1, x + 1)) parts.push(pier);
    }
    return parts;
  }
  let from = shift - half;
  for (let i = -half; i <= half; i++) {
    const x = shift + i;
    if (i < half && !blocked(x, x + 1)) continue;
    if (x > from) parts.push(box(kit, '#747a81', (from + x) / 2, soffit / 2, zc, x - from, soffit, depth));
    from = x + 1;
  }
  return parts;
}

/** The fallback's own span (no kit GLB): a ground line's bed, a viaduct's piers and deck. */
function plainSpan(kit, id, row, item) {
  const out = [], deck = row.height / item.size, [zc, depth] = depthOf(item.kind);
  const viaduct = item.kind === 'rail-viaduct' ? kit.build(id, item.kind, 1).children.slice(0, 4) : null; // piers + deck
  if (viaduct) out.push(...viaduct); else out.push(box(kit, '#747a81', 0, deck / 2, zc, 38, deck, depth));
  return out;
}
function plainTrain(kit, row, item) {
  const { size } = item, deck = row.height / size, train = row.kind === 'train', z = train ? .175 : 0, deep = train ? 3.75 : 4, y = train ? deck : deck + .5;
  return row.cars.map(at => {
    const car = new THREE.Group(), tall = row.tall / size;
    car.add(box(kit, train ? '#b2bcc1' : '#c7b7ad', 0, y + tall / 2, z, row.carLength / size, tall, deep),
      box(kit, '#657e90', 0, y + tall * .62, z, row.carLength / size - 1, tall * .26, deep + .06, true));
    car.position.x = at / size;
    return car;
  });
}

// Beyond the local built spans: a narrow continuous rail bed and two metal
// heads, with no new supports under a shortcut and no collision changes.
function extendCrossTrack(prop, kit, row, item, lo, hi) {
  const size = item.size, home = item.side * item.offset, deck = row.height / size;
  const [zc] = depthOf(item.kind);
  for (const [from,to] of [[-TOKYO_RAIL_DRAW_REACH, lo], [hi, TOKYO_RAIL_DRAW_REACH]]) {
    const x = ((from+to)/2-home)/size, span = (to-from)/size;
    prop.add(box(kit, '#626c78', x, deck-.18, zc, span, .36, 3));
  }
  // These kilometre-long thin boxes already have per-face vertex normals.
  // Fragment derivatives become unstable edge-on and flash white along the horizon.
  for (const rail of [-.745,.745])
    prop.add(box(kit,'#9398a2',-home/size,deck+.027,zc+rail,2*TOKYO_RAIL_DRAW_REACH/size,.054,.067,false,true));
}

/** Reuse fitted GLB cars and match the physics formation after the parent fit/scale. */
function fitLineFormation(train, step, row) {
  const [template, ...others] = train.children.slice();
  train.remove(...others);
  template.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(template);
  template.scale.x *= row.carLength / (bounds.max.x - bounds.min.x);
  template.updateWorldMatrix(true, true);
  bounds.setFromObject(template);
  template.position.x += (row.cars[0] - (bounds.min.x + bounds.max.x) / 2) * step;
  for (let i = 1; i < row.cars.length; i++) {
    const car = template.clone(); // shared geometry and material, no per-car fitting or new GPU assets
    car.position.x += (row.cars[i] - row.cars[0]) * step;
    train.add(car);
  }
}

/**
 * A streamed roadside prop as the scene draws it. A bridged rail line (authored Tokyo course, `bridged`) spans the
 * road and carries a moving train; everything else is the kit piece or the procedural prop as before.
 */
export function tokyoStreamedProp(kit, tokyo, id, item, level, bridged) {
  const row = bridged && id === 'tokyo' ? tokyoRailBridge(item) : undefined, runOn = id === 'tokyo' ? tokyoRunOn(item) : [];
  const model = tokyo?.roadside(item.kind, item.size, level, propParts(item.kind), runOn);
  if (!row) return model ?? kit.build(id, item.kind, item.size);
  const train = new THREE.Group(); train.name = 'Tokyo line train';
  const clearanceSpan = shortcutSpan(kit, row, item, 0);
  let prop = model, host;
  if (model) {
    // Every span's parked cars leave; the own span's become the one train that runs the whole line.
    model.children.slice().forEach((span, index) => {
      const inner = span.children[0], cars = row.kind === 'train' ? inner.children.slice(1) : inner.children.slice(-1);
      inner.remove(...cars);
      if (index === 0) {
        host = inner; train.add(...cars);
        if (clearanceSpan) inner.remove(...inner.children);
        return;
      }
      const runOnSpan = shortcutSpan(kit, row, item, runOn[index - 1]);
      if (runOnSpan) { span.removeFromParent(); prop.add(...runOnSpan); }
    });
  } else {
    prop = new THREE.Group(); prop.scale.setScalar(item.size); host = prop;
    if (!clearanceSpan) prop.add(...plainSpan(kit, id, row, item)); // no run-on: its boxes would cut through props only the kit tiers skip
    train.add(...plainTrain(kit, row, item));
  }
  if (clearanceSpan) prop.add(...clearanceSpan);
  prop.add(...bridgeOver(kit, row, item, !!model && row.across));
  const home = item.side * item.offset, back = 2 * home - row.near, kerb = -item.side * PROP_REACH;
  const visibleLo = model ? row.lo : Math.min(back,kerb), visibleHi = model ? row.hi : Math.max(back,kerb);
  extendCrossTrack(prop,kit,row,item,visibleLo,visibleHi);
  host.add(train);
  train.traverse(o => { o.userData.dynamic = true; });
  // One metre across the road, in the train's own frame (the kit fits its spans with a non-uniform scale).
  prop.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(host.matrixWorld).invert();
  const step = new THREE.Vector3(1, 0, 0).applyMatrix4(inverse).sub(new THREE.Vector3().applyMatrix4(inverse));
  if (model) fitLineFormation(train, step.x, row);
  train.userData.tokyoLine = { index: row.index, home, step: step.toArray(), at: 0, lo: row.lo, hi: row.hi };
  train.visible = false;
  return prop;
}

const trainsOf = new WeakMap(); // streamed chunk → its line trains, found once (a chunk is built whole, then added)
const found = [];
/** Once per frame: every drawn line train stands where its solid part is for this race time; hidden between passes. */
export function runTokyoLineTrains(root, time, seed) {
  const rows = tokyoRailBridges(), chunks = root.children;
  for (let c = 0; c < chunks.length; c++) {
    let trains = trainsOf.get(chunks[c]);
    if (!trains) {
      found.length = 0; chunks[c].traverse(o => { if (o.userData.tokyoLine) found.push(o); });
      trainsOf.set(chunks[c], trains = found.slice());
    }
    for (let t = 0; t < trains.length; t++) {
      const train = trains[t], line = train.userData.tokyoLine, row = rows[line.index], centre = tokyoLineTrainCentre(row, seed, time);
      if (centre !== centre) { train.visible = false; line.at = NaN; continue; }
      if (centre === line.at) continue;
      line.at = centre; train.visible = true;
      const metres = centre - line.home;
      train.position.set(line.step[0] * metres, line.step[1] * metres, line.step[2] * metres);
      // A car shows while any of it is on the drawn line: wherever its part is solid (over the road) it is seen.
      for (let i = 0; i < train.children.length; i++) {
        const mid = centre + row.cars[i];
        train.children[i].visible = mid + row.carLength / 2 > line.lo && mid - row.carLength / 2 < line.hi;
      }
    }
  }
}
