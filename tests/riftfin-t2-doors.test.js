// Riftfin T2 Garage doors: independent front-hinged swing doors on both LODs. The leaf is cut from the packaged body and
// glass (the trim mesh holds slots and intakes, nothing on the flank) by the planes in assets-src/cars/riftfin-t2/door-fit.json; its shut lines and pull ship as `door_handle_l/r`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Three from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { riftfinDoorPose, partitionRiftfinDoor, createRiftfinDoorPreview } from '../src/roadster-doors.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { doorAperture, riftfinFit } from '../src/roadster-door-aperture.ts';

const entry = MODEL_MANIFEST['riftfin-t2'];
const lods = [entry.url, entry.lods[0].url];
const load = async url => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/' + url, import.meta.url)));
  scene.updateMatrixWorld(true);
  return scene;
};
const leafParts = scene => ['body', 'glass_canopy'].map(name => {
  const mesh = scene.getObjectByName(name);
  assert.ok(mesh?.isMesh, `${name} ships as its own mesh so each can be cut`);
  return mesh;
});
// Hubs and tyre size (assets-src/cars/riftfin-t2/build.py WHEEL_X, TYRE_R, HUB_Z).
const TYRES = [[-1.03, -1.49], [1.03, -1.49], [-1.03, 1.62], [1.03, 1.62]];

test('Riftfin door swings out from its front edge, as a sports-car door: no lift, fixed hinge, 50-70 degrees', () => {
  for (const side of [-1, 1]) {
    const closed = riftfinDoorPose(side, 0), open = riftfinDoorPose(side, 1);
    const rear = new Three.Vector3(side * 1.1, .8, .95);
    const after = rear.clone().sub(closed.position).applyQuaternion(open.quaternion).add(open.position);
    assert.ok(after.x * side > 1.9, `the trailing edge swings well clear of the flank: ${after.x * side}`);
    assert.ok(after.z < rear.z - .5, 'the trailing edge arcs forward around the front hinge');
    assert.ok(Math.abs(after.y - rear.y) < .01 && Math.abs(open.position.z - closed.position.z) < .01, 'no lift and no moving hinge');
    const yaw = new Three.Euler().setFromQuaternion(open.quaternion, 'YXZ').y * side;
    assert.ok(yaw > .87 && yaw < 1.22, `opens ${(yaw * 180 / Math.PI).toFixed(0)} degrees`);
  }
});

for (const url of lods) {
  test(`${url}: body and glass each give two real leaves and a shell, and the pulls stay inside their leaf`, async () => {
    const scene = await load(url);
    for (const mesh of leafParts(scene)) {
      const { shell, left, right } = partitionRiftfinDoor(mesh.geometry, mesh.matrixWorld);
      const count = g => g.getAttribute('position').count;
      assert.ok(count(left) > 60 && count(right) > 60, `${mesh.name} has door faces on both sides`);
      assert.ok(count(shell) > count(left), `${mesh.name} keeps the fixed shell`);
      for (const g of [shell, left, right]) g.dispose();
    }
    const point = new Three.Vector3();
    for (const [i, side] of [-1, 1].entries()) {
      const handle = scene.getObjectByName(`door_handle_${i ? 'r' : 'l'}`);
      assert.ok(handle?.isMesh, `${url} ships both pulls and shut lines`);
      const positions = handle.geometry.attributes.position;
      const planes = doorAperture(side, riftfinFit);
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
    const controller = createRiftfinDoorPreview();
    try {
      controller.update(scene, parts, 1);
      parts.forEach((mesh, i) => assert.notEqual(mesh.geometry, originals[i], `${mesh.name} is cut`));
      for (const [i, side] of ['left', 'right'].entries()) {
        const hinge = scene.getObjectByName(`Riftfin T2 ${side} door hinge`);
        assert.ok(hinge, `${side} hinge`);
        assert.equal(handles[i].parent, hinge);
        assert.equal(hinge.children.filter(node => node.isMesh && node.geometry.attributes.position.count > 0).length >= 3, true, 'skin, glass and pull ride the door');
      }
      controller.update(scene, [], 0);
      parts.forEach((mesh, i) => assert.equal(mesh.geometry, originals[i]));
      assert.equal(scene.getObjectByName('Riftfin T2 left door hinge'), undefined);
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
      const { shell, left, right } = partitionRiftfinDoor(mesh.geometry, mesh.matrixWorld);
      shells.push([shell, mesh.matrixWorld]); leaves.push([left, -1, mesh.matrixWorld], [right, 1, mesh.matrixWorld]);
    }
    const raycaster = new Three.Raycaster();
    const meshes = shells.map(([g, matrix]) => {
      const m = new Three.Mesh(g, new Three.MeshBasicMaterial({ side: Three.DoubleSide }));
      m.matrixAutoUpdate = false; m.matrix.copy(matrix); m.updateMatrixWorld(true);
      return m;
    });
    const STEPS = 20, p = new Three.Vector3(), q = new Three.Vector3(), dir = new Three.Vector3();
    for (const [geometry, side, matrix] of leaves) {
      const closed = riftfinDoorPose(side, 0), position = geometry.getAttribute('position');
      const at = (i, amount) => {
        const pose = riftfinDoorPose(side, amount);
        return p.fromBufferAttribute(position, i).applyMatrix4(matrix).sub(closed.position).applyQuaternion(pose.quaternion).add(pose.position);
      };
      for (let i = 0; i < position.count; i += 25) {
        let prev = at(i, 0).clone();
        for (let s = 1; s <= STEPS; s++) {
          const here = at(i, s / STEPS).clone();
          for (const [x, z] of TYRES) {
            if (Math.abs(here.x - x) < .15) assert.ok(Math.hypot(here.y - .46, here.z - z) > .46, `leaf point inside the tyre at ${x},${z} (travel ${s / STEPS})`);
          }
          dir.subVectors(here, prev);
          const length = dir.length();
          if (length > 1e-6) {
            raycaster.set(prev, dir.divideScalar(length)); raycaster.far = length;
            const hit = raycaster.intersectObjects(meshes, false).find(h => h.distance > .004 && h.distance < length - .004);
            assert.ok(!hit, `leaf point passes through the fixed shell near ${q.copy(hit?.point ?? prev).toArray().map(n => n.toFixed(2))} (travel ${s / STEPS})`);
          }
          prev = here;
        }
      }
    }
    for (const mesh of meshes) { mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const [g] of leaves) g.dispose();
  });
}
