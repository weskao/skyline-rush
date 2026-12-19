// Solar Vortex GT two-seat race cockpit (docs/designs/solar-vortex-gt-interior/): real seat shells with harness
// openings, mounts, controls, footwell and door cards, on both shipped LODs, clear of the roof, deck and doors at
// every travel and invisible from outside the closed car. Builder: assets-src/cars/solar-vortex-gt/cockpit.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { LODS, loadSolar, region, cast, sweep, runs, worldTriangles, crossings, hull } from './helpers/solar-cockpit.js';
import { bindHardtop } from '../src/solar-hardtop.ts';
import { GARAGE_DOOR_MODELS } from '../src/roadster-doors.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';

const HULL = JSON.parse(readFileSync(new URL('./fixtures/solar-hull.json', import.meta.url), 'utf8'));
const meshesOf = node => { const out = []; node.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
const SHELL = new Set(['carbon', 'pad', 'quilt', 'perforated', 'alcantara']);
const isOpen = hit => !hit || !SHELL.has(region(hit));
const near = (a, b, tol) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
const at = node => node.getWorldPosition(new Vector3()).toArray();
/** Triangles per atlas region, judged at each triangle's UV centroid. */
function regions(meshes) {
  const out = {};
  for (const mesh of meshes) {
    const uv = mesh.geometry.attributes.uv, index = mesh.geometry.index;
    if (!uv) continue;
    const n = index ? index.count : uv.count;
    for (let i = 0; i < n; i += 3) {
      const k = [0, 1, 2].map(j => index ? index.getX(i + j) : i + j);
      const name = region({ uv: { x: k.reduce((s, v) => s + uv.getX(v), 0) / 3, y: k.reduce((s, v) => s + uv.getY(v), 0) / 3 } });
      out[name] = (out[name] ?? 0) + 1;
    }
  }
  return out;
}
const SEATS = [['solar_seat_l', -1], ['solar_seat_r', 1]];

for (const [lod, url] of LODS) {
  test(`${lod}: the cockpit names its seats, wheel and pedals where the driver sits`, async () => {
    const scene = await loadSolar(url), cockpit = scene.getObjectByName('solar_cockpit');
    assert.ok(cockpit, 'solar_cockpit node kept');
    const expect = { solar_seat_l: [-.403, .30, .14], solar_seat_r: [.403, .30, .14], solar_steering: [-.403, .80, -.43], solar_pedals: [-.403, .30, -1.03] };
    for (const [name, pos] of Object.entries(expect)) {
      const node = scene.getObjectByName(name);
      assert.ok(node, `${name} exists`);
      let up = node.parent;
      while (up && up !== cockpit) up = up.parent;
      assert.ok(up, `${name} hangs under solar_cockpit`);
      assert.ok(near(at(node), pos, .005), `${name} at ${pos}, got ${at(node).map(v => v.toFixed(3))}`);
    }
    const cabin = meshesOf(cockpit);
    assert.ok(cabin.every(m => m.material.name === 'solar_cabin' && m.material.map && m.material.emissiveMap), 'one textured cabin atlas material');
    assert.ok(!scene.getObjectByName('solar_piping') && !scene.getObjectByName('solar_wheel'), 'the old pad cockpit is gone');
  });

  test(`${lod}: both seats are the same shell, symmetric about their own centre`, async () => {
    const scene = await loadSolar(url);
    const [l, r] = SEATS.map(([name]) => meshesOf(scene.getObjectByName(name)));
    assert.ok(l.length > 0 && l.length === r.length);
    l.forEach((mesh, i) => assert.equal(mesh.geometry, r[i].geometry, 'one mesh drawn twice: identical seats'));
    for (const [name, side] of SEATS) {
      const box = new Box3().setFromObject(scene.getObjectByName(name), true), centre = box.getCenter(new Vector3());
      assert.ok(Math.abs(centre.x - side * .403) < .002, `${name} centred on its seat line`);
      assert.ok(box.max.x - box.min.x < .40 && Math.abs(box.max.x) <= .60 && Math.abs(box.min.x) >= .19, `${name} fits between tunnel and door`);
      assert.ok(Math.abs(box.min.y - .16) < .004, `${name} stands on the floor, not above or through it`);
    }
  });

  test(`${lod}: the seat shell has real harness openings, bolsters, wings and a fabric pad`, async () => {
    const scene = await loadSolar(url);
    for (const [name, side] of SEATS) {
      const seat = meshesOf(scene.getObjectByName(name)), cx = side * .403;
      const shoulder = sweep(seat, [cx, .84, .20], [0, 0, 1], [1, 0, 0], .15, .40, .002);
      assert.ok(runs(shoulder, isOpen).filter(n => n >= 12).length >= 2, `${name}: two shoulder slots through shell and pad`);
      assert.ok(runs(shoulder, h => !isOpen(h)).length >= 3, `${name}: shell around and between the slots`);
      const crotch = sweep(seat, [cx, .60, -.12], [0, -1, 0], [1, 0, 0], .08, .40, .002);
      assert.ok(runs(crotch, isOpen).some(n => n >= 12) && runs(crotch, h => !isOpen(h)).length >= 2, `${name}: crotch slot in the cushion`);
      for (const out of [-1, 1]) {
        const hip = sweep(seat, [cx, .47, .24], [out, 0, 0], [0, 0, 1], .08, .26, .002);
        assert.ok(runs(hip, isOpen).some(n => n >= 10) && hip.some(h => !isOpen(h)), `${name}: waist hole in the ${out < 0 ? 'left' : 'right'} bolster`);
        assert.ok(['carbon'].includes(region(cast(seat, [cx + out * .24, 1.0, .46], [-out, 0, 0], .25))), `${name}: head wing on the ${out < 0 ? 'left' : 'right'}`);
        assert.ok(SHELL.has(region(cast(seat, [cx, .62, .30], [out, 0, 0], .25))), `${name}: lumbar bolster`);
        assert.ok(SHELL.has(region(cast(seat, [cx, .40, -.08], [out, 0, 0], .25))), `${name}: thigh bolster`);
      }
      assert.ok(['pad', 'quilt', 'perforated'].includes(region(cast(seat, [cx, .70, .10], [0, 0, 1], .5))), `${name}: fabric pad faces the driver`);
      assert.equal(region(cast(seat, [cx, .70, .90], [0, 0, -1], .6)), 'carbon', `${name}: carbon shell behind`);
      const counts = regions(seat);
      for (const part of ['carbon', 'quilt', 'webbing', 'buckle', 'bolt', 'plate', 'red']) assert.ok(counts[part] > 0, `${name}: ${part} modelled`);
    }
  });

  test(`${lod}: each seat bolts to side plates with holes, latches and a six-point harness`, async () => {
    const scene = await loadSolar(url);
    for (const [name, side] of SEATS) {
      const seat = meshesOf(scene.getObjectByName(name)), cx = side * .403, ox = cx + side * .30;
      const plate = sweep(seat, [ox, .225, .07], [-side, 0, 0], [0, 0, 1], .18, .25, .002);
      const face = Math.min(...plate.filter(Boolean).map(h => h.distance));
      assert.ok(runs(plate, h => !h || h.distance > face + .004).filter(n => n >= 5).length >= 2, `${name}: holes through the side plate`);
      const bolts = sweep(seat, [ox, .285, .07], [-side, 0, 0], [0, 0, 1], .18, .25, .002);
      assert.ok(runs(bolts, h => region(h) === 'bolt').length >= 2, `${name}: bolt heads on the side plate`);
      assert.equal(region(cast(seat, [cx, .205, -.60], [0, 0, 1], .5)), 'red', `${name}: quick-release latch lever`);
      for (const dx of [-.085, .085]) assert.equal(region(cast(seat, [cx + dx, 1.2, .40], [0, -1, 0], .5)), 'webbing', `${name}: shoulder belt over the shoulder`);
      assert.equal(region(cast(seat, [cx, .45, -.60], [0, 0, 1], .7)), 'buckle', `${name}: cam-lock buckle at the lap`);
    }
    const cabin = meshesOf(scene.getObjectByName('solar_cockpit'));
    assert.equal(region(cast(cabin, [0, .74, .30], [0, 0, 1], .4)), 'steel', 'harness bar across the bulkhead');
  });

  test(`${lod}: wheel, displays, switches, pedals, floor, sills, bulkheads and door cards`, async () => {
    const scene = await loadSolar(url), cockpit = scene.getObjectByName('solar_cockpit'), cabin = meshesOf(cockpit);
    const eye = [-.403, 1.04, .32], toward = p => p.map((v, i) => v - eye[i]);
    assert.equal(region(cast(cabin, eye, toward([-.403, .965, -.74]))), 'display', 'driver cluster over the wheel rim');
    assert.equal(region(cast(cabin, eye, toward([-.20, .955, -.76]))), 'lap', 'separate lap-time display');
    assert.equal(region(cast(cabin, [0, .95, -.30], [0, -.21, -.50])), 'switches', 'physical switch panel');
    const wheel = meshesOf(scene.getObjectByName('solar_steering')), wc = regions(wheel);
    for (const part of ['rim', 'hub', 'alloy', 'yellow']) assert.ok(wc[part] > 0, `steering wheel ${part}`);
    // Reference 04: dark carbon spokes, only the shift paddles are bare alloy.
    for (const dx of [-.09, .09]) assert.equal(region(cast(wheel, [-.403 + dx, .902, -.148], [0, -.34, -.94], .5)), 'carbon', `${dx < 0 ? 'left' : 'right'} spoke is carbon`);
    const rim = sweep(wheel, [-.403, .80, -.20], [0, 0, -1], [0, 1, 0], .22, .5, .002);
    assert.ok(runs(rim, h => region(h) === 'rim').length >= 2, 'rim top and flat bottom');
    const pedals = sweep(meshesOf(scene.getObjectByName('solar_pedals')), [-.403, .30, -.75], [0, 0, -1], [1, 0, 0], .16, .5, .002);
    assert.equal(runs(pedals, h => region(h) === 'pedal').length, 3, 'clutch, brake and throttle');
    assert.equal(region(cast(cabin, [-.585, .30, -.75], [0, 0, -1], .5)), 'deadpedal', 'dead pedal');
    const bulkhead = cast(cabin, [-.403, .45, -.90], [0, 0, -1], .5);
    assert.ok(bulkhead && Math.abs(bulkhead.point.z + 1.22) < .03, 'footwell bulkhead');
    const floor = cast(cabin, [-.403, .25, -.85], [0, -1, 0], .3);
    assert.ok(region(floor) === 'floor' && Math.abs(floor.point.y - .16) < .012, 'anti-slip footwell floor');
    for (const side of [-1, 1]) {
      const sill = cast(cabin, [side * .67, .6, -.20], [0, -1, 0], .5);
      assert.ok(region(sill) === 'sillplate' && Math.abs(sill.point.y - .312) < .012, 'sill plate');
      // A root child the door group carries (door-hardware.ts MOVING), never a child of the handle mesh: meshopt
      // quantization would split a mesh node that has children, and the handle would stop being a Mesh.
      const card = scene.getObjectByName(`door_card_${side < 0 ? 'l' : 'r'}`);
      assert.ok(card && card.parent === scene.getObjectByName('body').parent, 'door card is a model-root door part');
      assert.ok(scene.getObjectByName(`door_handle_${side < 0 ? 'l' : 'r'}`)?.isMesh, 'the handle stays one mesh');
      assert.equal(region(cast(meshesOf(card), [side * .30, .60, -.20], [side, 0, 0], .5)), 'card', 'carbon door card');
      assert.ok(regions(meshesOf(card)).strap > 0, 'pull strap');
    }
    const tunnel = cast(cabin, [0, .8, -.20], [0, -1, 0], .7);
    assert.ok(tunnel && tunnel.point.y > .30 && tunnel.point.y < .50, 'centre tunnel');
    const rear = cast(cabin, [0, .55, .20], [0, 0, 1], .6);
    assert.ok(rear && Math.abs(rear.point.z - .60) < .03, 'rear bulkhead');
    const tray = cast(cabin, [0, .775, 1.0], [0, -1, 0], .3);
    assert.ok(tray && tray.point.y > .60, 'hardtop stowage tray');
    const counts = regions(cabin);
    for (const part of ['vent', 'bolt', 'floor', 'sillplate']) assert.ok(counts[part] > 0, `cabin ${part}`);
  });

  test(`${lod}: roof, deck and doors clear the cockpit through their whole travel`, async () => {
    const scene = await loadSolar(url), cockpit = scene.getObjectByName('solar_cockpit');
    const fixed = worldTriangles(cockpit), fixedBox = new Box3().setFromObject(cockpit, true);
    const clear = (moving, what) => {
      if (!new Box3().setFromObject(moving, true).intersectsBox(fixedBox)) return;
      const hits = crossings(worldTriangles(moving), fixed);
      assert.deepEqual(hits, [], `${what} passes through the cockpit at ${JSON.stringify(hits)}`);
    };
    const pose = bindHardtop(scene), roof = scene.getObjectByName('solar_roof'), deck = scene.getObjectByName('solar_deck');
    for (let i = 0; i <= 40; i++) {
      pose(i / 40);
      scene.updateMatrixWorld(true);
      clear(roof, `roof at t=${i / 40}`);
      clear(deck, `deck at t=${i / 40}`);
    }
    pose(0);
    addPlayerCarTrim(scene, 'solar-vortex-gt');
    const shown = node => { for (let o = node; o; o = o.parent) if (!o.visible) return false; return true; };
    for (const side of ['l', 'r']) assert.ok(shown(scene.getObjectByName(`door_card_${side}`)), 'the door card shows with the doors shut');
    const profile = GARAGE_DOOR_MODELS.get('solar-vortex-gt'), root = scene.getObjectByName('body').parent;
    const preview = profile.create(), sources = profile.meshes.map(n => root.getObjectByName(n)).filter(Boolean);
    try {
      for (let i = 1; i <= 20; i++) {
        preview.update(root, sources, i / 20);
        root.updateMatrixWorld(true);
        for (const name of profile.fit.hinges) clear(root.getObjectByName(name), `${name} at ${i / 20}`);
      }
      for (const [i, side] of ['l', 'r'].entries()) {
        let up = root.getObjectByName(`door_card_${side}`);
        while (up && up.name !== profile.fit.hinges[i]) up = up.parent;
        assert.ok(up, 'the door card rides with its door');
      }
    } finally {
      preview.update(root, [], 0);
      preview.dispose();
    }
  });

  test(`${lod}: the cockpit stays inside the closed car and its shell`, async () => {
    const scene = await loadSolar(url), cockpit = scene.getObjectByName('solar_cockpit');
    const shell = ['body', 'glass_canopy', 'well_liners'].map(n => scene.getObjectByName(n)).filter(Boolean);
    assert.deepEqual(crossings(worldTriangles(cockpit), worldTriangles(shell)), [], 'no cockpit part pierces the body, glass or wheel wells');
    const now = hull(scene), was = HULL[lod];
    for (const view of Object.keys(was)) {
      const rows = new Map(now[view].map(([row, lo, hi]) => [row, [lo, hi]]));
      assert.equal(rows.size, was[view].length, `${view}: same silhouette rows`);
      for (const [row, lo, hi] of was[view]) {
        const [a, b] = rows.get(row) ?? [NaN, NaN];
        assert.ok(Math.abs(a - lo) <= 2 && Math.abs(b - hi) <= 2, `${view} row ${row}: ${a}..${b} vs ${lo}..${hi} mm`);
      }
    }
  });
}
