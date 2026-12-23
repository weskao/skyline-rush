// Catalog-wide door hardware contract (docs/designs/3d-pipeline/vehicle-door-structure/README.md): on every
// packaged GLB, High and Low, both doors keep their hinges, linkage and jambs physically attached to the body and to
// the door at every sampled travel, opening and closing, and a shut car draws none of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';
import { GARAGE_DOOR_MODELS, doorPose } from '../src/roadster-doors.ts';
import { doorAperture } from '../src/roadster-door-aperture.ts';
import { isDoorHardware } from '../src/door-hardware.ts';

// Cars whose GLB has not been rebuilt with assets-src/cars/door_kit.py yet. A car's door branch removes its own id;
// integration leaves this empty.
const PENDING = new Set();
const TRAVEL = [.1, .25, .5, .75, 1, .75, .5, .25, .1, 0];
const SIDES = [['l', -1], ['r', 1]];

const worldPoints = mesh => {
  const p = mesh.geometry.getAttribute('position'), out = [];
  for (let i = 0; i < p.count; i++) out.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
  return out;
};
const meshesOf = node => { const out = []; node.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
/** World triangles of `meshes` that come within `pad` of `box`. */
function trianglesNear(meshes, box, pad = .01) {
  const near = box.clone().expandByScalar(pad), out = [], tri = new T.Box3();
  for (const mesh of meshes) {
    const pts = worldPoints(mesh), index = mesh.geometry.index;
    const n = index ? index.count : pts.length;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => pts[index ? index.getX(i + k) : i + k]);
      if (near.intersectsBox(tri.setFromPoints([a, b, c]))) out.push(new T.Triangle(a, b, c));
    }
  }
  return out;
}
function gap(points, triangles) {
  let best = Infinity;
  const q = new T.Vector3();
  for (const p of points) for (const t of triangles) best = Math.min(best, t.closestPointToPoint(p, q).distanceTo(p));
  return best;
}
const ballAround = (centre, r) => new T.Box3(centre.clone().subScalar(r), centre.clone().addScalar(r));

for (const [model, profile] of GARAGE_DOOR_MODELS) {
  const manifest = MODEL_MANIFEST[model], { fit } = profile, hw = fit.hardware;
  const conventional = /conventional/.test(fit.style);
  for (const url of [manifest.url, ...manifest.lods.map(lod => lod.url)]) {
    test(`${url}: hinges, jambs and links stay attached to body and door through a full open-close cycle`,
      { todo: PENDING.has(model) && `${model} still waits for the shared door kit` }, async () => {
        assert.ok(hw, `${model} door-fit.json declares its "hardware" block`);
        const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
        const body = scene.getObjectByName('body'), root = body.parent;
        addPlayerCarTrim(scene, model);
        root.updateMatrixWorld(true);
        const named = name => { const node = root.getObjectByName(name); assert.ok(node, `${url} ships ${name}`); return node; };
        const fixed = SIDES.map(([s]) => named(`door_hinge_fixed_${s}`));
        const leaves = SIDES.map(([s]) => named(`door_hinge_leaf_${s}`));
        const links = SIDES.map(([s]) => (fit.links ?? []).map(link => named(`${link.node}_${s}`)));
        const hardware = [];
        root.traverse(o => { if (isDoorHardware(o.name)) hardware.push(o); });
        assert.ok(hardware.length >= 4 && hardware.every(o => !o.visible), 'a shut car draws no door hardware');
        const fixedRest = fixed.map(f => f.matrixWorld.clone()), leafRest = leaves.map(l => l.matrix.clone());
        // The pin axis: vertical through the pivot for a conventional door, else the one axis a fixed-axis door turns
        // about (doorPose), pointing up. Hinges sit at stations along it (`hingeS`, or `hingeY` above the pivot).
        const axes = SIDES.map(([, side]) => {
          if (conventional) return new T.Vector3(0, 1, 0);
          const q = doorPose(side, 1, fit).quaternion, a = new T.Vector3(q.x, q.y, q.z).normalize();
          return a.y < 0 ? a.negate() : a;
        });
        const origins = SIDES.map(([, side]) => new T.Vector3(side * fit.pivot[0], fit.pivot[1], fit.pivot[2]));
        const stations = hw.hingeS ?? hw.hingeY.map(y => y - fit.pivot[1]);
        const along = (p, i) => p.clone().sub(origins[i]).dot(axes[i]);
        const axisGap = (p, i) => p.clone().sub(origins[i]).addScaledVector(axes[i], -along(p, i)).length();
        const joint = (s, i) => origins[i].clone().addScaledVector(axes[i], s);
        // The knuckles, picked on the shut car: every vertex within a knuckle radius of the pin axis, door half past
        // each hinge station, body half before it. Turning about that pin keeps each one at its distance from the axis.
        const knuckles = SIDES.map(([, side], i) => stations.map(s => {
          const band = (p, lo, hi) => { const t = along(p, i); return t >= lo - .001 && t <= hi + .001 && axisGap(p, i) <= hw.knuckleR + .001; };
          const body = worldPoints(fixed[i]).filter(p => band(p, s - hw.knuckleH, s));
          const leafPoints = worldPoints(leaves[i]);
          const door = leafPoints.map((p, k) => [k, p]).filter(([, p]) => band(p, s, s + hw.knuckleH))
            .map(([k, p]) => [k, axisGap(p, i)]);
          assert.ok(body.length >= 6 && door.length >= 6, `${url} ${side < 0 ? 'left' : 'right'} hinge at station ${s} has both knuckles on the pin axis`);
          // Each knuckle is a cylinder round that axis, not stray hardware inside the radius: the rig turns about the same
          // fit pivot, so a mesh built on another axis would otherwise pass the drift check trivially.
          const rim = gaps => gaps.filter(g => Math.abs(g - hw.knuckleR) <= .001).length;
          assert.ok(rim(body.map(p => axisGap(p, i))) >= 8 && rim(door.map(([, g]) => g)) >= 8,
            `${url} ${side < 0 ? 'left' : 'right'} hinge at station ${s}: both knuckles are cylinders of knuckleR on the pin axis`);
          // ...and wraps the pin: vertices on both sides of the axis along two directions across it.
          const across = [new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1)].map(u => u.addScaledVector(axes[i], -u.dot(axes[i])).normalize());
          const surroundsPin = points => across.every(u => { const off = points.map(p => p.clone().sub(origins[i]).dot(u));
            return off.some(o => o < -hw.knuckleR / 2) && off.some(o => o > hw.knuckleR / 2); });
          assert.ok(surroundsPin(body) && surroundsPin(door.map(([k]) => leafPoints[k])),
            `${url} ${side < 0 ? 'left' : 'right'} hinge at station ${s} has both knuckles around the pin axis`);
          return door;
        }));
        const linkRest = links.map(side => side.map(n => n.quaternion.clone()));
        const sources = profile.meshes.map(name => root.getObjectByName(name)).filter(o => o?.isMesh);
        const original = body.geometry;

        // Fixed parts sit on the closed body, the strap's ends on their own mounts.
        SIDES.forEach(([, side], i) => {
          const pts = worldPoints(fixed[i]);
          const box = new T.Box3().setFromPoints(pts);
          assert.ok(gap(pts, trianglesNear([body], box)) <= .005, `${fixed[i].name} is mounted on the body skin`);
          (fit.links ?? []).forEach((link, k) => {
            const anchor = new T.Vector3(side * link.body[0], link.body[1], link.body[2]);
            assert.ok(links[i][k].getWorldPosition(new T.Vector3()).distanceTo(anchor) < 1e-4, `${links[i][k].name} sits on its body anchor`);
            assert.ok(gap([anchor], trianglesNear([fixed[i]], ballAround(anchor, .02))) <= .005, `${links[i][k].name} body end is on the fixed mount`);
            const door = new T.Vector3(side * link.door[0], link.door[1], link.door[2]);
            assert.ok(gap([door], trianglesNear([leaves[i]], ballAround(door, .02))) <= .005, `${links[i][k].name} door end is on the door`);
          });
        });

        const preview = profile.create();
        try {
          for (const amount of TRAVEL) {
            preview.update(root, sources, amount);
            root.updateMatrixWorld(true);
            SIDES.forEach(([, side], i) => {
              const open = amount > 0;
              assert.equal(fixed[i].visible && leaves[i].visible, open, `hardware is drawn only while a door is open (${amount})`);
              assert.equal(fixed[i].parent, root);
              assert.ok(fixed[i].matrixWorld.equals(fixedRest[i]), 'the fixed mount never moves');
              if (!open) return;
              const hinge = root.getObjectByName(fit.hinges[i]);
              assert.equal(leaves[i].parent, hinge, 'the door-side hardware rides the door');
              assert.ok(doorPose(side, amount, fit).position.distanceTo(doorPose(side, 0, fit).position) < 1e-9,
                'a door turns about its pins without moving them');
              // Every hinge: the door knuckle stays on the pin and meets the fixed knuckle end to end, at this angle.
              const leafPts = worldPoints(leaves[i]);
              stations.forEach((s, h) => {
                const drift = Math.max(...knuckles[i][h].map(([k, r]) => Math.abs(axisGap(leafPts[k], i) - r)));
                assert.ok(drift <= .001, `${leaves[i].name} turns about its pin at station ${s}, travel ${amount}: ${(drift * 1000).toFixed(1)} mm off`);
              });
              for (const s of stations) {
                const around = ballAround(joint(s, i), hw.knuckleR + .01);
                const near = leafPts.filter(p => around.containsPoint(p));
                assert.ok(near.length > 0, `${leaves[i].name} has a knuckle at station ${s}`);
                const contact = gap(near, trianglesNear([fixed[i]], around, 0));
                assert.ok(contact <= .002, `${leaves[i].name} rides its pin at station ${s}, travel ${amount}: ${(contact * 1000).toFixed(1)} mm`);
              }
              // Every link: still on its body anchor, aimed at its door anchor, long enough to reach it.
              (fit.links ?? []).forEach((link, k) => {
                const node = links[i][k];
                const body0 = new T.Vector3(side * link.body[0], link.body[1], link.body[2]);
                const closed = doorPose(side, 0, fit), now = doorPose(side, amount, fit);
                const door = new T.Vector3(side * link.door[0], link.door[1], link.door[2])
                  .sub(closed.position).applyQuaternion(closed.quaternion.clone().invert()).applyQuaternion(now.quaternion).add(now.position);
                assert.ok(node.getWorldPosition(new T.Vector3()).distanceTo(body0) < 1e-4, `${node.name} stays on the body`);
                const rest = new T.Vector3(side * (link.door[0] - link.body[0]), link.door[1] - link.body[1], link.door[2] - link.body[2]);
                const aim = rest.clone().normalize().applyQuaternion(node.getWorldQuaternion(new T.Quaternion()));
                const want = door.clone().sub(body0);
                assert.ok(aim.angleTo(want) < .01, `${node.name} points at its door anchor (travel ${amount})`);
                const bar = new T.Box3().setFromObject(node, true);
                assert.ok(bar.distanceToPoint(door) < .003, `${node.name} reaches the door (travel ${amount})`);
              });
            });
            if (amount === .5) SIDES.forEach((_, i) => {
              const pts = worldPoints(leaves[i]);
              const panes = meshesOf(root.getObjectByName(fit.hinges[i])).filter(m => m !== leaves[i] && !isDoorHardware(m.name) && !/^door_handle/.test(m.name));
              assert.ok(gap(pts, trianglesNear(panes, new T.Box3().setFromPoints(pts))) <= .005, `${leaves[i].name} is built onto the door skin`);
            });
          }
          assert.equal(body.geometry, original, 'closing restores the body');
          SIDES.forEach((_, i) => {
            assert.equal(leaves[i].parent, root);
            assert.ok(leaves[i].matrix.equals(leafRest[i]) || leaves[i].matrix.elements.every((e, k) => Math.abs(e - leafRest[i].elements[k]) < 1e-6));
            links[i].forEach((node, k) => assert.ok(node.quaternion.angleTo(linkRest[i][k]) < 1e-9, `${node.name} returns to rest`));
          });
          assert.ok(hardware.every(o => !o.visible), 'closed again, the hardware is hidden');
        } finally { preview.dispose(); }
      });
  }
}

test('the pending list only names cars that still lack the kit', () => {
  for (const model of PENDING) assert.ok(GARAGE_DOOR_MODELS.has(model), `${model} is a door car`);
});

// Owner, 2026-12-15: an open door looks like a real sports car's. Seen from outside only the short hinge arm shows,
// in the front shut-line gap; brackets, jamb liners and links stay inside the fender cavity and the door box, and
// nothing passes through a skin at any travel. The paint is the closed car's (body, glass and the meshes the door
// is cut from), probed by rays from outside across (-x) and from above (-y) at each vertex. Body-fixed parts are
// measured where they stand, door-side parts in the door's own frame, and each link must lie in the fender cavity
// (ahead of the front shut plane, under the paint) or in the door box (behind it, under the door's paint), or, on a
// dihedral door, under both where the swung front plane leaves a wedge between them.
const SKIN_TOLERANCE = .0005;
/** The outermost paint along an axis-aligned line (axis 0: x at (y, z); 1: y at (x, z)), triangles bucketed on a
 * 2 cm grid of the other two axes; -Infinity where no paint crosses the line. */
function paintProbe(meshes, cell = .02) {
  const grids = [new Map(), new Map()], other = [[1, 2], [0, 2]];
  const key = (u, v) => Math.floor(u / cell) * 100003 + Math.floor(v / cell);
  for (const mesh of meshes) {
    const pts = worldPoints(mesh), index = mesh.geometry.index, n = index ? index.count : pts.length;
    for (let i = 0; i < n; i += 3) {
      const tri = [0, 1, 2].map(k => pts[index ? index.getX(i + k) : i + k].toArray());
      other.forEach(([a, b], g) => {
        const lo = [a, b].map(c => Math.floor(Math.min(...tri.map(p => p[c])) / cell));
        const hi = [a, b].map(c => Math.floor(Math.max(...tri.map(p => p[c])) / cell));
        for (let u = lo[0]; u <= hi[0]; u++) for (let v = lo[1]; v <= hi[1]; v++) {
          const k = u * 100003 + v;
          if (!grids[g].has(k)) grids[g].set(k, []);
          grids[g].get(k).push(tri);
        }
      });
    }
  }
  return {
    outer(axis, u, v, sign) {
      const [a, b] = other[axis];
      let best = -Infinity;
      for (const [p, q, r] of grids[axis].get(key(u, v)) ?? []) {
        const d = (q[a] - p[a]) * (r[b] - p[b]) - (r[a] - p[a]) * (q[b] - p[b]);
        if (Math.abs(d) < 1e-14) continue;
        const s = ((u - p[a]) * (r[b] - p[b]) - (r[a] - p[a]) * (v - p[b])) / d;
        const t = ((q[a] - p[a]) * (v - p[b]) - (u - p[a]) * (q[b] - p[b])) / d;
        if (s < -1e-9 || t < -1e-9 || s + t > 1 + 1e-9) continue;
        best = Math.max(best, sign * (p[axis] + s * (q[axis] - p[axis]) + t * (r[axis] - p[axis])));
      }
      return best;
    },
  };
}
for (const [model, profile] of GARAGE_DOOR_MODELS) {
  const manifest = MODEL_MANIFEST[model], { fit } = profile, conventional = /conventional/.test(fit.style);
  for (const url of [manifest.url, ...manifest.lods.map(lod => lod.url)]) {
    test(`${url}: no door hardware stands outside the paint, from the shut car to full travel`,
      { todo: PENDING.has(model) && `${model} still waits for the shared door kit` }, async () => {
        const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
        const body = scene.getObjectByName('body'), root = body.parent;
        addPlayerCarTrim(scene, model);
        root.updateMatrixWorld(true);
        const sources = profile.meshes.map(name => root.getObjectByName(name)).filter(o => o?.isMesh);
        // Taken before opening, which swaps the body for its cut geometry and moves the door panes.
        const paint = paintProbe(sources);
        /** Metres p stands outside the closed paint (<= 0 under it); Infinity where no paint covers it. */
        const outside = (p, side) => {
          const flank = paint.outer(0, p.y, p.z, side), top = paint.outer(1, p.x, p.z, 1);
          return Math.max(side * p.x - flank, p.y - top);
        };
        const toDoorFrame = (p, side, amount) => {
          const closed = doorPose(side, 0, fit), now = doorPose(side, amount, fit);
          return p.clone().sub(now.position).applyQuaternion(now.quaternion.clone().invert())
            .applyQuaternion(closed.quaternion).add(closed.position);
        };
        const report = (bad, what) => bad.length === 0 ? '' :
          `${what}: ${bad.length} vertices outside, worst ${(bad[0][0] * 1000).toFixed(1)} mm at `
          + bad[0][1].toArray().map(c => c.toFixed(3)).join(', ');
        const worstFirst = list => list.sort((a, b) => b[0] - a[0]);
        const failures = [];
        const preview = profile.create();
        try {
          for (const amount of [.25, .5, 1]) {
            preview.update(root, sources, amount);
            root.updateMatrixWorld(true);
            for (const [s, side] of SIDES) {
              const front = doorAperture(side, fit)[2];
              const check = (name, gapOf) => {
                const bad = [];
                for (const mesh of meshesOf(root.getObjectByName(name))) for (const p of worldPoints(mesh)) {
                  const gap = gapOf(p);
                  if (gap > SKIN_TOLERANCE) bad.push([gap, p]);
                }
                const line = report(worstFirst(bad), `${name} at travel ${amount}`);
                if (line) failures.push(line);
              };
              check(`door_hinge_fixed_${s}`, p => outside(p, side));
              check(`door_hinge_leaf_${s}`, p => outside(toDoorFrame(p, side, amount), side));
              for (const link of fit.links ?? []) check(`${link.node}_${s}`, p => {
                const door = toDoorFrame(p, side, amount);
                const cavity = front(p) <= 0 ? outside(p, side) : Infinity;
                const box = front(door) >= 0 ? outside(door, side) : Infinity;
                // A dihedral door turns about a tilted axis, so its front plane swings off the body's: a strut bolted
                // to the door's front frame crosses the wedge between the two planes, and there it is under both paints.
                const wedge = !conventional && front(p) > 0 && front(door) < 0
                  ? Math.max(outside(p, side), outside(door, side)) : Infinity;
                return Math.min(cavity, box, wedge);
              });
            }
          }
        } finally { preview.update(root, sources, 0); preview.dispose(); }
        assert.deepEqual(failures, [], `${url}: door hardware stands outside the paint`);
      });
  }
}

// The same owner rule along every edge. The probe above samples vertices, so a part whose ends both stand under some
// paint while its middle crosses a skin passes it. Trap (2026-12-15): the Vantaire GT's rear jamb and door box ran
// through the side intake's hidden inner face, and the front return swept through the fender from half travel. The
// skins are the open car's: the cut body and every other paint mesh, and the door panes that move with the door.
const EDGE_PENDING = new Set(['riftfin-t2',    // its own build.py: rear jamb, door box and check strap cross skins
  'solar-vortex-gt']);                         // hinge fixed/leaf cross the body and door panel; a separate task
const CELL = .05, MOUNT = .002;                 // a crossing within 2 mm of an edge's end is where the part is mounted
/** World triangles of `meshes`, bucketed on a CELL grid so an edge only meets the triangles near it. */
function skinGrid(meshes) {
  const grid = new Map(), box = new T.Box3();
  for (const mesh of meshes) {
    const pts = worldPoints(mesh), index = mesh.geometry.index, n = index ? index.count : pts.length;
    for (let t = 0; t < n; t += 3) {
      const tri = [0, 1, 2].map(c => pts[index ? index.getX(t + c) : t + c]);
      tri.mesh = mesh.name;
      const [lo, hi] = [box.setFromPoints(tri).min, box.max].map(v => v.clone().divideScalar(CELL).floor());
      for (let i = lo.x; i <= hi.x; i++) for (let j = lo.y; j <= hi.y; j++) for (let k = lo.z; k <= hi.z; k++) {
        const key = `${i},${j},${k}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(tri);
      }
    }
  }
  return grid;
}
/** Edges of `mesh` that cross a skin in `grid` away from both ends: [crossing point, skin mesh name]. */
function crossings(mesh, grid) {
  const pts = worldPoints(mesh), index = mesh.geometry.index, n = index ? index.count : pts.length, out = [];
  const ray = new T.Ray(), hit = new T.Vector3(), seen = new Set();
  for (let t = 0; t < n; t += 3) for (let c = 0; c < 3; c++) {
    const a = index ? index.getX(t + c) : t + c, b = index ? index.getX(t + (c + 1) % 3) : t + (c + 1) % 3;
    const id = Math.min(a, b) * pts.length + Math.max(a, b);
    if (seen.has(id)) continue;
    seen.add(id);
    const dir = pts[b].clone().sub(pts[a]), len = dir.length();
    if (len <= 2 * MOUNT) continue;
    ray.set(pts[a], dir.divideScalar(len));
    const lo = pts[a].clone().min(pts[b]).divideScalar(CELL).floor(), hi = pts[a].clone().max(pts[b]).divideScalar(CELL).floor();
    const tested = new Set();
    search: for (let i = lo.x; i <= hi.x; i++) for (let j = lo.y; j <= hi.y; j++) for (let k = lo.z; k <= hi.z; k++) {
      for (const tri of grid.get(`${i},${j},${k}`) ?? []) {
        if (tested.has(tri)) continue;
        tested.add(tri);
        if (!ray.intersectTriangle(tri[0], tri[1], tri[2], false, hit)) continue;
        const d = hit.distanceTo(pts[a]);
        if (d > MOUNT && d < len - MOUNT) { out.push([hit.clone(), tri.mesh]); break search; }
      }
    }
  }
  return out;
}
for (const [model, profile] of GARAGE_DOOR_MODELS) {
  const manifest = MODEL_MANIFEST[model], { fit } = profile;
  for (const url of [manifest.url, ...manifest.lods.map(lod => lod.url)]) {
    test(`${url}: no door hardware edge passes through a skin, at any travel`,
      { todo: EDGE_PENDING.has(model) && `${model} still has door hardware edges through a skin` }, async () => {
        const { scene } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
        const body = scene.getObjectByName('body'), root = body.parent;
        addPlayerCarTrim(scene, model);
        root.updateMatrixWorld(true);
        const sources = profile.meshes.map(name => root.getObjectByName(name)).filter(o => o?.isMesh);
        const failures = [];
        const preview = profile.create();
        try {
          for (const amount of [.1, .25, .5, .75, 1]) {
            preview.update(root, sources, amount);
            root.updateMatrixWorld(true);
            const panes = fit.hinges.flatMap(name => meshesOf(root.getObjectByName(name))
              .filter(o => !isDoorHardware(o.name) && !/^door_handle/.test(o.name)));
            const grid = skinGrid([...sources, ...panes]), hardware = [];
            root.traverse(o => { if (o.isMesh && isDoorHardware(o.name)) hardware.push(o); });
            assert.ok(hardware.length >= 4, `${url} ships its door hardware`);
            for (const mesh of hardware) {
              const hits = crossings(mesh, grid);
              if (hits.length) failures.push(`${mesh.name} at travel ${amount}: ${hits.length} edges through `
                + `${[...new Set(hits.map(h => h[1]))].join(', ')}, first at ${hits[0][0].toArray().map(v => v.toFixed(3)).join(', ')}`);
            }
          }
        } finally { preview.update(root, sources, 0); preview.dispose(); }
        assert.deepEqual(failures, [], `${url}: door hardware edges pass through a skin`);
      });
  }
}

test('the edge pending list only names door cars', () => {
  for (const model of EDGE_PENDING) assert.ok(GARAGE_DOOR_MODELS.has(model), `${model} is a door car`);
});
