import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, Ray, Raycaster, Triangle, Vector3 } from 'three';
import { Octree } from 'three/addons/math/Octree.js';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { checkGlb, summarize, parseGlb } from '../scripts/assets/check-glb.mjs';
import { rearPortsOf, pivotOf } from '../src/rear-ports.ts';
import { doorPose, GARAGE_DOOR_MODELS, partitionDoor } from '../src/roadster-doors.ts';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';
import { isDoorHardware } from '../src/door-hardware.ts';

const entry = MODEL_MANIFEST['cyan-widebody-gt'];
const urls = [entry.url, entry.lods[0].url];
const read = url => readFileSync(new URL('../public/' + url, import.meta.url));

function crossesSkin(mesh, transform, skin, tolerance) {
  const vertices = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index;
  const points = Array.from({ length: vertices.count }, (_, vertex) =>
    new Vector3().fromBufferAttribute(vertices, vertex).applyMatrix4(transform));
  const ray = new Ray(), hit = new Vector3(), box = new Box3(), triangle = new Triangle();
  const edgeHits = (start, end, face) => {
    ray.origin.copy(start);
    ray.direction.subVectors(end, start);
    const length = ray.direction.length();
    if (length <= 2 * tolerance) return false;
    ray.direction.divideScalar(length);
    return ray.intersectTriangle(face.a, face.b, face.c, false, hit) &&
      hit.distanceTo(start) > tolerance && hit.distanceTo(start) < length - tolerance;
  };
  const edgesHit = (from, to) => edgeHits(from.a, from.b, to) || edgeHits(from.b, from.c, to) || edgeHits(from.c, from.a, to);
  for (let offset = 0; offset < (index?.count ?? points.length); offset += 3) {
    const corners = [0, 1, 2].map(edge => points[index ? index.getX(offset + edge) : offset + edge]);
    triangle.set(...corners);
    const nearby = [];
    skin.getBoxTriangles(box.setFromPoints(corners), nearby);
    if (nearby.some(face => edgesHit(triangle, face) || edgesHit(face, triangle))) return hit;
  }
}

for (const [i, url] of urls.entries()) {
  test(`Cyan GT ${i ? 'low' : 'high'}: hardware stays inboard of the paint`, async () => {
    const { scene } = await parseGlb(read(url));
    const body = scene.getObjectByName('body');
    const root = body.parent;
    const profile = GARAGE_DOOR_MODELS.get(entry.id);
    const preview = profile.create();
    const sources = profile.meshes.map(name => root.getObjectByName(name)).filter(mesh => mesh?.isMesh);
    const ray = new Ray();
    const point = new Vector3();
    const normal = new Vector3();
    const failures = [];
    const surfaces = new Map();
    addPlayerCarTrim(scene, entry.id);
    try {
      for (let step = 0; step <= 40; step++) {
        const amount = step / 40;
        preview.update(root, sources, amount);
        scene.updateMatrixWorld(true);
        const treeFor = skin => {
          if (!surfaces.has(skin.geometry)) surfaces.set(skin.geometry, new Octree().fromGraphNode(new Mesh(skin.geometry)));
          return surfaces.get(skin.geometry);
        };
        for (const [index, side, suffix] of [[0, -1, 'l'], [1, 1, 'r']]) {
          const inward = new Vector3(-side, 0, 0);
          const hinge = root.getObjectByName(profile.fit.hinges[index]);
          const skins = [body, ...(amount ? [hinge.children.find(child => child.geometry?.getAttribute('position') &&
            child.material === body.material)] : [])];
          assert.ok(skins.every(Boolean), 'the painted shell and open door skin are present');
          for (const [skinIndex, skin] of skins.entries()) {
            const tree = treeFor(skin);
            const toSkin = skin.matrixWorld.clone().invert();
            const probe = 1 / skin.matrixWorld.getMaxScaleOnAxis();
            root.traverse(mesh => {
              if (!mesh.isMesh || !isDoorHardware(mesh.name) || !mesh.name.endsWith('_' + suffix)) return;
              const onDoor = mesh.parent === hinge;
              const onLink = mesh.parent !== root && !onDoor;
              const vertices = mesh.geometry.getAttribute('position');
              const transform = toSkin.clone().multiply(mesh.matrixWorld);
              if (!amount || onLink || onDoor !== Boolean(skinIndex) || amount === 1) {
                const crossing = crossesSkin(mesh, transform, tree, .0005 * probe);
                if (crossing) failures.push(`${mesh.name} crosses the ${skinIndex ? 'door' : 'body'} at travel ${amount}, ${crossing.applyMatrix4(skin.matrixWorld).toArray().map(value => value.toFixed(3))}`);
              }
              if (amount && !onLink && (amount < 1 || onDoor !== Boolean(skinIndex))) return;
              let worst = 0;
              let location;
              for (let vertex = 0; vertex < vertices.count; vertex++) {
                point.fromBufferAttribute(vertices, vertex).applyMatrix4(transform);
                ray.origin.copy(point).addScaledVector(inward, -probe);
                ray.direction.copy(inward);
                const hit = tree.rayIntersect(ray);
                if (!hit || hit.triangle.getNormal(normal).dot(inward) >= -.2) continue;
                const outboard = hit.distance / probe - 1;
                if (outboard > worst) {
                  worst = outboard;
                  location = point.clone().applyMatrix4(skin.matrixWorld).toArray().map(value => value.toFixed(3));
                }
              }
              if (worst > .0005) failures.push(`${mesh.name} at ${amount} against ${skinIndex ? 'door' : 'body'}: ${(worst * 1000).toFixed(1)} mm outboard at ${location}`);
            });
          }
        }
      }
      assert.equal(failures.length, 0, failures.join('\n'));
    } finally {
      preview.dispose();
    }
  });

  test(`Cyan GT ${i ? 'low' : 'high'}: GLB contract, four ring lights, and exhaust VFX at two separate pairs`, async () => {
    const bytes = read(url);
    const summary = await summarize(bytes);
    assert.deepEqual(checkGlb(summary, entry), []);
    assert.deepEqual(summary.usedMaterials.sort(), [...entry.materials].sort());
    const { scene } = await parseGlb(bytes);
    const nozzles = [1, 2, 3, 4].map(n => scene.getObjectByName('nozzle_rear_0' + n));
    const at = nozzles.map(n => pivotOf(n, scene));
    assert.equal(at.length, 4);
    assert.ok(at[0][0] < at[1][0] && at[1][0] < -.6 && at[2][0] > .6 && at[2][0] < at[3][0]);
    assert.ok(Math.abs(at[0][0] + at[3][0]) < 1e-4 && Math.abs(at[1][0] + at[2][0]) < 1e-4);
    assert.ok(at.every(p => Math.abs(p[1] - .38) < 1e-4 && Math.abs(p[2] - 2.48) < 1e-4));
    const ports = rearPortsOf(scene);
    assert.equal(ports.length, 4);
    ports.forEach((port, j) => assert.ok(Math.abs(port.position[0] - ports[0].position[0] - (at[j][0] - at[0][0])) < 1e-4));
    for (let n = 1; n <= 4; n++) assert.ok(scene.getObjectByName('tail_ring_0' + n)?.isMesh);
    const wheels = { fl: [-1.05,.46,-1.35], fr: [1.05,.46,-1.35], rl: [-1.05,.46,1.42], rr: [1.05,.46,1.42] };
    for (const [side, expected] of Object.entries(wheels)) {
      const wheel = scene.getObjectByName('wheel_' + side);
      assert.ok(wheel.getObjectByName('wheel_' + side + '_spin'));
      pivotOf(wheel, scene).forEach((v, axis) => assert.ok(Math.abs(v - expected[axis]) < 1e-4));
    }
    addPlayerCarTrim(scene, entry.id);
    let draws = 0;
    scene.traverseVisible(node => { if (node.isMesh) draws++; });
    assert.equal(draws, 55, 'the closed car retains its draw count');
  });

  test(`Cyan GT ${i ? 'low' : 'high'}: the upper front edge clears the fixed skin as it starts to open`, async () => {
    const { scene } = await parseGlb(read(url));
    scene.updateMatrixWorld(true);
    const { fit, meshes } = GARAGE_DOOR_MODELS.get(entry.id);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const parts = meshes.map(name => {
      const mesh = scene.getObjectByName(name);
      const split = partitionDoor(mesh.geometry, mesh.matrixWorld, fit);
      const fixed = new Mesh(split.shell, material);
      fixed.matrixAutoUpdate = false;
      fixed.matrix.copy(mesh.matrixWorld);
      fixed.updateMatrixWorld(true);
      return { ...split, fixed };
    });
    const fixed = parts.map(part => part.fixed);
    const point = new Vector3(), ray = new Raycaster(undefined, undefined, .005, .08);
    try {
      for (const [side, key] of [[-1, 'left'], [1, 'right']]) {
        const rest = doorPose(side, 0, fit), open = doorPose(side, .05, fit);
        const full = doorPose(side, 1, fit);
        const out = new Vector3(side, 0, 0);
        let sampled = 0;
        let minPinClearance = Infinity;
        for (const part of parts) {
          const vertices = part[key].getAttribute('position');
          for (let v = 0; v < vertices.count; v++) {
            point.fromBufferAttribute(vertices, v).applyMatrix4(part.fixed.matrixWorld);
            const restZ = point.z;
            const fullZ = point.clone().sub(rest.position).applyQuaternion(full.quaternion).add(full.position).z;
            minPinClearance = Math.min(minPinClearance, restZ - rest.position.z, fullZ - full.position.z);
            if (point.y < .95 || point.y > 1.03 || point.z > fit.frontZ + fit.frontSlope * (point.y - fit.sillY) + .06) continue;
            sampled++;
            point.sub(rest.position).applyQuaternion(open.quaternion).add(open.position);
            ray.set(point, out);
            const [skin] = ray.intersectObjects(fixed, false);
            assert.ok(!skin, `front edge ${skin?.distance.toFixed(3)} m under the fixed skin at y ${point.y.toFixed(2)} z ${point.z.toFixed(2)} (travel 0.05)`);
          }
        }
        assert.ok(sampled > 0, 'upper front edge is present on both doors');
        // A fixed yaw through less than 180° cannot reach forward of the pin if both endpoints stay behind it.
        assert.ok(minPinClearance > 0, `door skin stays behind the pin on side ${side}`);
      }
    } finally {
      material.dispose();
      parts.forEach(({ shell, left, right }) => [shell, left, right].forEach(geometry => geometry.dispose()));
    }
  });
}

test('mobile GLB is independently simplified and smaller', async () => {
  const high = await summarize(read(urls[0])), low = await summarize(read(urls[1]));
  assert.ok(low.triangles < high.triangles * .6);
  assert.ok(low.bytes < high.bytes * .7);
});
