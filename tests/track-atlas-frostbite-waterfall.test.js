import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrostbiteRaceScene, createCorridorHeight, ROAD_HALF } from '../src/frostbite-race-scene.ts';
import { frostbiteFrame, FROSTBITE_TRACK } from '../src/courses/frostbite-race.ts';

test('frozen waterfall is layered into opaque terrain tiles outside every ground driving line', () => {
  const stage = createFrostbiteRaceScene(new THREE.Scene());
  const ice = [];
  stage.group.traverse(object => {
    if (object.name === 'canyon-terrain' && object.geometry.userData.waterfallFirstVertex !== undefined) ice.push(object);
  });
  assert.ok(ice.length >= 1 && ice.length <= 4);
  const ground = createCorridorHeight();
  const points = Array.from({length: Math.floor(FROSTBITE_TRACK.length / 5) + 1}, (_, i) => frostbiteFrame(i * 5).point);
  let triangles = 0, footing = 0, high = 0, supports = 0;
  const colors = new Set();
  for (const mesh of ice) {
    const g = mesh.geometry, first = g.userData.waterfallFirstVertex;
    supports += g.userData.waterfallSupportCount ?? 0;
    const pos = g.getAttribute('position'), color = g.getAttribute('color');
    assert.equal(mesh.parent.children.length, 1);
    assert.ok(mesh.material.vertexColors && !mesh.material.transparent && mesh.material.depthWrite);
    triangles += (g.index.count - 20 * 20 * 6) / 3;
    for (let i = first; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let nearest = Infinity, at = -1;
      for (let j = 0; j < points.length; j++) {
        const d = (points[j].x - x) ** 2 + (points[j].z - z) ** 2;
        if (d < nearest) { nearest = d; at = j * 5; }
      }
      assert.ok(Math.sqrt(nearest) > ROAD_HALF + 16, `ice vertex at ${at}m sits only ${Math.sqrt(nearest)}m from race centreline`);
      assert.ok(at > 3204 && at < 4075);
      if (y < ground(x,z) - .25) footing++;
      if (y > ground(x,z) + 24) high++;
      colors.add(`${color.getX(i)}/${color.getY(i)}/${color.getZ(i)}`);
    }
  }
  assert.equal(supports,6,'two editable stone headwalls per frozen curtain');
  assert.ok(triangles >= 500 && triangles <= 1900);
  assert.ok(footing >= 30 && high >= 60);
  assert.ok(colors.size >= 6);
  stage.update(3450);
  assert.ok(ice.every(m => m.parent.visible));
  stage.update(9000);
  assert.ok(ice.every(m => !m.parent.visible));
  stage.dispose();
});
