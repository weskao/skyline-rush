// Front-hinged Garage doors: independent swing doors on both LODs. Each leaf is cut from
// the packaged meshes by the planes in assets-src/cars/<id>/door-fit.json; its shut lines and pull ship as `door_handle_l/r`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Three from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { doorPose, partitionDoor, GARAGE_DOOR_MODELS } from '../src/roadster-doors.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { doorAperture, doorFrontZ } from '../src/roadster-door-aperture.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';

// Hubs (build.py) and a point on the trailing edge at belt height. The third component overrides the standard 0.46 m tyre radius.
const CARS = {
  'solar-vortex-gt': {
    tyres: [[-.945, -1.335, .395], [.945, -1.335, .395], [-.965, 1.525, .407], [.965, 1.525, .407]],
    trailing: [.99, .8, .49],
  },
  'riftfin-t2': { tyres: [[-1.03, -1.49], [1.03, -1.49], [-1.03, 1.62], [1.03, 1.62]], trailing: [1.1, .8, .95] },
  'cyan-widebody-gt': { tyres: [[-1.05, -1.35], [1.05, -1.35], [-1.05, 1.42], [1.05, 1.42]], trailing: [1.1, .8, .38] },
};
// Known: Cyan's upper front edge sits ahead of its hinge axis and dips ~6 mm under the A-pillar skin early in travel.
// Its door is not converted yet; drop it from this set with its fix. Every other car must keep its front edge outboard.
const DIVES_UNDER_FENDER = new Set(['cyan-widebody-gt']);
const load = async url => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/' + url, import.meta.url)));
  scene.updateMatrixWorld(true);
  return scene;
};

// Every swing ray stays horizontal. Bucket the non-indexed shell triangles by height to keep
// full travel checks practical for dense scans. Include both sides of a band boundary.
const band = y => Math.floor(y * 40);
function heightIndex(geometry, matrix) {
  const positions = geometry.getAttribute('position'), indices = new Map(), point = new Three.Vector3();
  const height = i => point.fromBufferAttribute(positions, i).applyMatrix4(matrix).y;
  for (let i = 0; i < positions.count; i += 3) {
    const a = height(i), b = height(i + 1), c = height(i + 2);
    for (let y = band(Math.min(a, b, c) - 1e-6); y <= band(Math.max(a, b, c) + 1e-6); y++) {
      if (!indices.has(y)) indices.set(y, []);
      indices.get(y).push(i, i + 1, i + 2);
    }
  }
  return new Map(Array.from(indices, ([y, list]) => [y, new Three.Uint32BufferAttribute(list, 1)]));
}

for (const [id, { tyres, trailing }] of Object.entries(CARS)) {
  const entry = MODEL_MANIFEST[id], { fit, create, meshes } = GARAGE_DOOR_MODELS.get(id);
  const pose = (side, amount) => doorPose(side, amount, fit);
  const leafParts = scene => meshes.map(name => {
    const mesh = scene.getObjectByName(name);
    assert.ok(mesh?.isMesh, `${name} ships as its own mesh so it can be cut`);
    return mesh;
  });

  const scissor = fit.style === 'scissor';
  if (!scissor) test(`${id} door swings out from its front edge, as a sports-car door: no lift, fixed hinge, 50-70 degrees`, () => {
    for (const side of [-1, 1]) {
      const closed = pose(side, 0), open = pose(side, 1);
      const rear = new Three.Vector3(side * trailing[0], trailing[1], trailing[2]);
      const after = rear.clone().sub(closed.position).applyQuaternion(open.quaternion).add(open.position);
      assert.ok(after.x * side > 1.9, `the trailing edge swings well clear of the flank: ${after.x * side}`);
      assert.ok(after.z < rear.z - .5, 'the trailing edge arcs forward around the front hinge');
      assert.ok(Math.abs(after.y - rear.y) < .01 && Math.abs(open.position.z - closed.position.z) < .01, 'no lift and no moving hinge');
      const yaw = new Three.Euler().setFromQuaternion(open.quaternion, 'YXZ').y * side;
      assert.ok(yaw > .87 && yaw < 1.22, `opens ${(yaw * 180 / Math.PI).toFixed(0)} degrees`);
    }
  });

  for (const url of [entry.url, entry.lods[0].url]) {
    if (id === 'riftfin-t2') test(`${url}: both door leaves stay pinned and their shut lines follow the paint`, async () => {
      const scene = await load(url);
      const parts = leafParts(scene);
      const paint = parts[0].material;
      const line = scene.getObjectByName('door_handle_r');
      const matchesPaint = () => ['r', 'g', 'b'].every(c => Math.abs(line.material.color[c] - .78 * paint.color[c]) < 1e-5);
      assert.ok(matchesPaint(), 'the master bakes the same tone');
      const ray = new Three.Raycaster(), sample = new Three.Vector3(), direction = new Three.Vector3();
      for (const [tag, side] of [['l', -1], ['r', 1]]) {
        for (const kind of ['fixed', 'leaf']) {
          const hardware = scene.getObjectByName(`door_hinge_${kind}_${tag}`);
          assert.ok(hardware?.isMesh);
          const positions = hardware.geometry.attributes.position;
          for (let v = 0; v < positions.count; v += 2) {
            sample.fromBufferAttribute(positions, v).applyMatrix4(hardware.matrixWorld);
            ray.set(new Three.Vector3(1.6 * side, sample.y, sample.z), direction.set(-side, 0, 0));
            const skin = ray.intersectObject(parts[0])[0];
            assert.ok(skin && side * (sample.x - skin.point.x) < .003, `${hardware.name} must sit under the closed paint`);
          }
        }
      }
      addPlayerCarTrim(scene, id);
      const controller = create();
      try {
        for (const amount of [0, .25, .5, .75, 1, 0]) {
          controller.update(scene, parts, amount);
          scene.updateMatrixWorld(true);
          for (const [i, side] of [-1, 1].entries()) {
            const tag = i === 0 ? 'l' : 'r';
            const fixed = scene.getObjectByName(`door_hinge_fixed_${tag}`);
            const moving = scene.getObjectByName(`door_hinge_leaf_${tag}`);
            const pin = pose(side, 0).position;
            assert.ok(fixed?.isMesh && moving?.isMesh, 'both brackets are authored in this LOD');
            assert.equal(fixed.parent, scene);
            assert.equal(moving.parent, amount ? scene.getObjectByName(fit.hinges[i]) : scene);
            assert.ok(pose(side, amount).position.distanceTo(pin) < 1e-8, 'the pin stays on the body');
            for (const height of [.51, .74]) {
              const joint = pin.clone().setY(height);
              assert.ok(new Three.Box3().setFromObject(fixed, true).containsPoint(joint));
              assert.ok(new Three.Box3().setFromObject(moving, true).containsPoint(joint));
            }
          }
          for (const hex of [0x52575f, 0xd1adff, 0x191e20]) {
            paint.color.setHex(hex);
            line.onBeforeRender(null, null, null, line.geometry, line.material);
            assert.ok(matchesPaint());
          }
        }
      } finally { controller.dispose(); }
    });

    test(`${url}: body and glass each give two real leaves and a shell, and the pulls stay inside their leaf`, async () => {
      const scene = await load(url);
      for (const mesh of leafParts(scene).filter(m => m.name === 'body' || m.name === 'glass_canopy')) {
        const { shell, left, right } = partitionDoor(mesh.geometry, mesh.matrixWorld, fit);
        const count = g => g.index?.count ?? g.getAttribute('position').count;
        assert.ok(count(left) > 60 && count(right) > 60, `${mesh.name} has door faces on both sides`);
        assert.ok(count(shell) > count(left), `${mesh.name} keeps the fixed shell`);
        for (const g of [shell, left, right]) g.dispose();
      }
      const point = new Three.Vector3();
      for (const [i, side] of [-1, 1].entries()) {
        const handle = scene.getObjectByName(`door_handle_${i ? 'r' : 'l'}`);
        assert.ok(handle?.isMesh, `${url} ships both pulls and shut lines`);
        const positions = handle.geometry.attributes.position;
        const planes = doorAperture(side, fit);
        assert.ok(positions.count > 60, 'a perimeter line and a pull, not a stub');
        for (let v = 0; v < positions.count; v++) {
          point.fromBufferAttribute(positions, v).applyMatrix4(handle.matrixWorld);
          assert.ok(planes.every(plane => plane(point) > 0), `${url} trim must stay within its moving leaf`);
        }
      }
    });

    test(`${url}: opening swaps in the leaves and hinges, closing restores the shell and the pulls`, async () => {
      const scene = await load(url);
      const parts = leafParts(scene), originals = parts.map(mesh => mesh.geometry);
      const handles = ['l', 'r'].map(side => scene.getObjectByName(`door_handle_${side}`));
      const rest = handles.map(handle => handle.position.clone());
      const controller = create();
      try {
        controller.update(scene, parts, 1);
        parts.forEach((mesh, i) => assert.notEqual(mesh.geometry, originals[i], `${mesh.name} is cut`));
        for (const [i, name] of fit.hinges.entries()) {
          const hinge = scene.getObjectByName(name);
          assert.ok(hinge, name);
          assert.equal(handles[i].parent, hinge);
          assert.equal(hinge.children.filter(node => node.isMesh && node.geometry.attributes.position.count > 0).length >= 3, true, 'skin, glass and pull ride the door');
        }
        controller.update(scene, [], 0);
        parts.forEach((mesh, i) => assert.equal(mesh.geometry, originals[i]));
        assert.equal(scene.getObjectByName(fit.hinges[0]), undefined);
        handles.forEach((handle, i) => {
          assert.equal(handle.parent, scene);
          assert.ok(handle.position.distanceTo(rest[i]) < 1e-6);
        });
      } finally { controller.dispose(); }
    });

    // A swept point of the leaf may not cross the fixed shell or enter a tyre at any travel: fender, wheel and A pillar.
    test(`${url}: the leaf clears the fixed shell and all four tyres over its whole travel`, async () => {
      const scene = await load(url);
      const shells = [], leaves = [];
      for (const mesh of leafParts(scene)) {
        const { shell, left, right } = partitionDoor(mesh.geometry, mesh.matrixWorld, fit);
        // Sample the same triangle corners and travel intervals independent of shared vertices.
        shells.push([shell.toNonIndexed(), mesh.matrixWorld]);
        leaves.push([left.toNonIndexed(), -1, mesh.matrixWorld], [right.toNonIndexed(), 1, mesh.matrixWorld]);
      }
      const raycaster = new Three.Raycaster();
      const solids = shells.map(([g, matrix]) => {
        const m = new Three.Mesh(g, new Three.MeshBasicMaterial({ side: Three.DoubleSide }));
        m.userData.bands = heightIndex(g, matrix);
        m.userData.spans = new Map();
        m.matrixAutoUpdate = false; m.matrix.copy(matrix); m.updateMatrixWorld(true);
        return m;
      });
      const STEPS = 20, p = new Three.Vector3(), q = new Three.Vector3(), dir = new Three.Vector3();
      for (const [geometry, side, matrix] of leaves) {
        const closed = pose(side, 0), position = geometry.getAttribute('position');
        const at = (i, amount) => {
          const open = pose(side, amount);
          return p.fromBufferAttribute(position, i).applyMatrix4(matrix).sub(closed.position).applyQuaternion(open.quaternion).add(open.position);
        };
        // Every vertex of the strip along the front edge (the part that swings into the fender), a sample of the rest.
        for (let i = 0; i < position.count; i++) {
          const rest = p.fromBufferAttribute(position, i).applyMatrix4(matrix);
          const frontStrip = rest.z <= doorFrontZ(rest.y, fit) + .06;
          if (i % 25 && !frontStrip) continue;
          for (const m of solids) m.geometry.setIndex(m.userData.bands.get(band(rest.y)) ?? null);
          let prev = at(i, 0).clone();
          for (let s = 1; s <= STEPS; s++) {
            const here = at(i, s / STEPS).clone();
            if (scissor) {
              for (const m of solids) {
                const lo = band(Math.min(here.y, prev.y)), hi = band(Math.max(here.y, prev.y));
                const { spans, bands } = m.userData, key = lo + ',' + hi;
                if (!spans.has(key)) {
                  const list = [];
                  for (let y = lo; y <= hi; y++) list.push(...(bands.get(y)?.array ?? []));
                  spans.set(key, new Three.Uint32BufferAttribute(list, 1));
                }
                m.geometry.setIndex(spans.get(key));
              }
            } else assert.ok(Math.abs(here.y - prev.y) < 1e-8, 'a front hinge stays horizontal');
            for (const [x, z, radius = .46] of tyres) {
              if (Math.abs(here.x - x) < .15) assert.ok(Math.hypot(here.y - radius, here.z - z) > radius, `leaf point inside the tyre at ${x},${z} (travel ${s / STEPS})`);
            }
            dir.subVectors(here, prev);
            const length = dir.length();
            if (length > 1e-6) {
              raycaster.set(prev, dir.divideScalar(length)); raycaster.far = length;
              const hit = raycaster.intersectObjects(solids, false).find(h => h.distance > .004 && h.distance < length - .004);
              assert.ok(!hit, `leaf point passes through the fixed shell near ${q.copy(hit?.point ?? prev).toArray().map(n => n.toFixed(2))} (travel ${s / STEPS})`);
            }
            // A front edge ahead of the hinge axis swings inward: it dives under the fender skin without crossing it.
            if (frontStrip && !DIVES_UNDER_FENDER.has(id)) {
              // Local: a skin just outboard of the point (5 mm-8 cm), not a flare overhanging it from further out.
              raycaster.set(here, dir.set(side, 0, 0)); raycaster.far = .08;
              const skin = raycaster.intersectObjects(solids, false).find(h => h.distance > .005);
              assert.ok(!skin, `front edge ${skin?.distance.toFixed(3)} m under the fixed skin at y ${here.y.toFixed(2)} z ${here.z.toFixed(2)} (travel ${s / STEPS})`);
            }
            prev = here;
          }
        }
      }
      for (const mesh of solids) { mesh.geometry.dispose(); mesh.material.dispose(); }
      for (const [g] of leaves) g.dispose();
    });
  }
}
