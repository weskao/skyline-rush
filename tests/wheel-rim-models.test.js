import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Raycaster, Vector3 } from 'three';
import { readWheelGlb } from './helpers/wheel-rim-glb.js';

const finishes = {
  'bridge-5': ['cbd4dc', 'b43239'],
  'arc-3': ['2054af', '39cabb', '008e94'],
  'fork-6': ['d8ad78', 'ad6335', 'c08750'],
  lattice: ['167677', 'b86a43', 'c9d4da'],
  'slot-8': ['693b5c', 'ca7742', 'ff8035'],
};

for (const [file, swatches] of Object.entries(finishes)) {
  test(file + ': machined face, cut edges and through windows', async () => {
    const { scene, parser } = await readWheelGlb(new URL('../public/models/wheel-rims/' + file + '.glb', import.meta.url));
    assert.equal(parser.json.materials.length, 1);
    const mesh = scene.getObjectByName('rim_finish');
    const { position, color } = mesh.geometry.attributes;
    const colors = new Set();
    let radius = 0;
    for (let i = 0; i < position.count; i++) {
      radius = Math.max(radius, Math.hypot(position.getX(i), position.getY(i)));
      colors.add(new Color().fromBufferAttribute(color, i).getHexString());
    }
    assert.ok(Math.abs(radius - 1) < 1e-5);
    for (const hex of swatches) assert.ok(colors.has(hex), file + ' missing #' + hex);
    const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
    function front(r, angle) {
      ray.ray.origin.set(r * Math.cos(angle), r * Math.sin(angle), 1);
      return ray.intersectObject(mesh, false)[0];
    }
    const solid = (r, angle) => !!front(r, angle);
    const sections = {
      'arc-3': [[.65, 3]], 'fork-6': [[.43, 6], [.79, 12]], 'bridge-5': [[.53, 10]],
      lattice: [[.39, 5], [.53, 10], [.78, 20]], 'slot-8': [[.63, 8]],
    };
    for (const [r, count] of sections[file]) {
      const samples = Array.from({ length: 360 }, (_, i) => solid(r, i * Math.PI / 180));
      assert.equal(samples.filter((hit, i) => hit && !samples.at(i - 1)).length, count, file + ' at ' + r);
    }
    if (file === 'lattice') {
      const cap = front(0, 0);
      assert.equal(new Color().fromBufferAttribute(color, cap.face.a).getHexString(), 'c9d4da');
      for (let i = 0; i < 5; i++) {
        const angle = Math.PI / 2 + i * 2 * Math.PI / 5;
        const arm = front(.706, angle + .139);
        const cross = front(.706, angle + Math.PI / 5);
        assert.ok(arm.point.z - cross.point.z > .02, 'the copper X is behind the machined fork');
        assert.equal(new Color().fromBufferAttribute(color, cross.face.a).getHexString(), 'b86a43');
      }
    }
    if (file !== 'bridge-5') return;
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI / 2 + i * 2 * Math.PI / 5;
      assert.equal(solid(.53, angle), false);
      for (const sign of [-1, 1]) assert.ok(solid(.53, angle + sign * .16));
      assert.ok(solid(.89, angle));
    }
  });
}
