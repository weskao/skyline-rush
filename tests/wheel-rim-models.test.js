import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Raycaster, Vector3 } from 'three';
import { finishProfiles, readWheelGlb } from './helpers/wheel-rim-glb.js';

const finishes = {
  'bridge-5': ['cbd4dc', 'b43239'],
  'arc-3': ['1034a0', '10aab0', '008e94', 'ced6dc'],
  'fork-6': ['c59b68', 'ad6335', 'c08750', '202125'],
  lattice: ['167677', 'c46024', 'c9d4da', '722c0a'],
  'slot-8': ['55344e', 'ca7742', 'e75c1b', '43243c'],
};

// Weight the normals by front-view area so subdividing a bevel cannot inflate its share.
function finishArea({ index, attributes: { position, normal, color } }, hex) {
  const area = { total: 0, flat: 0, slope: 0 };
  const swatch = new Color();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const weight = [a, b, c].filter(j => swatch.fromBufferAttribute(color, j).getHexString() === hex).length / 3;
    if (!weight) continue;
    if (Math.max(position.getZ(a), position.getZ(b), position.getZ(c)) < 0) continue;
    const x = position.getX(a), y = position.getY(a);
    const projected = ((position.getX(b) - x) * (position.getY(c) - y)
      - (position.getY(b) - y) * (position.getX(c) - x)) * weight / 2;
    if (projected <= 0) continue;
    const nz = (normal.getZ(a) + normal.getZ(b) + normal.getZ(c)) / 3;
    area.total += projected;
    if (nz > Math.cos(5 * Math.PI / 180)) area.flat += projected;
    else if (nz > Math.cos(30 * Math.PI / 180)) area.slope += projected;
  }
  return area;
}

for (const [file, swatches] of Object.entries(finishes)) {
  test(file + ': machined face, cut edges and through windows', async () => {
    const { scene, parser } = await readWheelGlb(new URL('../public/models/wheel-rims/' + file + '.glb', import.meta.url));
    assert.equal(parser.json.materials.length, 1);
    const mesh = scene.getObjectByName('rim_finish');
    assert.deepEqual([mesh.material.roughness, mesh.material.metalness], finishProfiles.get(file));
    const { position, color } = mesh.geometry.attributes;
    const colors = new Set();
    let radius = 0;
    for (let i = 0; i < position.count; i++) {
      radius = Math.max(radius, Math.hypot(position.getX(i), position.getY(i)));
      colors.add(new Color().fromBufferAttribute(color, i).getHexString());
    }
    assert.ok(Math.abs(radius - 1) < 1e-5);
    for (const hex of swatches) assert.ok(colors.has(hex), file + ' missing #' + hex);
    if (file === 'arc-3') {
      assert.ok(finishArea(mesh.geometry, swatches[1]).total < .36, 'thin turquoise edge');
      assert.ok(finishArea(mesh.geometry, swatches[0]).slope > 1.3, 'curved cobalt face');
    } else if (file === 'lattice') {
      assert.ok(finishArea(mesh.geometry, swatches[1]).slope > .03, 'curved copper shoulders');
    } else if (file === 'fork-6' || file === 'slot-8') {
      const { flat, total } = finishArea(mesh.geometry, swatches[0]);
      assert.ok(flat / total < (file === 'fork-6' ? .32 : .38), file + ' has a flat face');
    }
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
    if (file === 'arc-3') {
      // The concept's crescent stays wide from its head to its tail (degrees open per window).
      for (const [r, least] of [[.55, 40], [.85, 34]]) {
        const open = Array.from({ length: 360 }, (_, i) => solid(r, i * Math.PI / 180)).filter(hit => !hit).length / 3;
        assert.ok(open >= least, 'arc-3 window opens ' + open + ' degrees at ' + r);
      }
    }
    if (file === 'fork-6') {
      // Look through all six large windows and all six forks from the studio camera.
      ray.ray.origin.set(0, 0, 3.4);
      const tint = j => new Color().fromBufferAttribute(color, j).getHexString();
      const palette = ({ face }) => new Set([face.a, face.b, face.c].map(tint));
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        const sample = r => {
          ray.ray.direction.set(r * Math.cos(angle), r * Math.sin(angle), -3.4).normalize();
          return ray.intersectObject(mesh, false)[0];
        };
        const ring = sample(.84), groove = sample(.88), wall = sample(.91);
        assert.ok(ring.face.normal.z > .45, 'gold ledge must face out of the barrel');
        assert.ok(groove.point.z - ring.point.z > .05 && wall.point.z - groove.point.z > .05);
        assert.deepEqual(palette(ring), new Set(['b66c2f', 'ff9047']));
        assert.deepEqual(palette(groove), new Set(['904620']));
        assert.deepEqual(palette(wall), new Set(['e47730']));
      }
    }
    if (file === 'lattice') {
      const cap = front(0, 0);
      assert.equal(new Color().fromBufferAttribute(color, cap.face.a).getHexString(), 'c9d4da');
      for (let i = 0; i < 5; i++) {
        const angle = Math.PI / 2 + i * 2 * Math.PI / 5;
        const arm = front(.706, angle + .139);
        const cross = front(.706, angle + Math.PI / 5);
        assert.ok(arm.point.z - cross.point.z > .02, 'the copper X is behind the machined fork');
        assert.equal(new Color().fromBufferAttribute(color, cross.face.a).getHexString(), swatches[1]);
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
