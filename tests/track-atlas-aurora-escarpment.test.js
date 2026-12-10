import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('Aurora escarpment is opaque, grounded and kept on the inland side of the lake', () => {
  const scene = new THREE.Scene(), route = classicRoadRoute('aurora');
  const rocks = createAuroraEscarpment(scene);
  const center = new THREE.Vector3();
  try {
    rocks.update(route, 600, 'low');
    const mesh = scene.children[0];
    assert.equal(scene.children.length, 1);
    assert.equal(mesh.count, 10);
    assert.ok(mesh.isInstancedMesh && mesh.material.vertexColors && !mesh.material.transparent);
    assert.ok(mesh.geometry.getAttribute('position').count <= 96);
    const version = mesh.instanceMatrix.version;
    const local = mesh.position.clone();
    rocks.update(route, 625, 'low');
    assert.equal(mesh.instanceMatrix.version, version, 'sub-bay motion does not stream matrices');
    assert.notDeepEqual(mesh.position.toArray(),local.toArray());
    const transforms = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let index = 0; index < mesh.count; index++) {
      const s = 600 + (index-2)*60;
      mesh.getMatrixAt(index,transforms);
      p.setFromMatrixPosition(transforms);
      const [x,z] = route.point(s, -40);
      const [ox,oz] = route.point(s, 0);
      center.set(ox,route.elevation(s),oz);
      const inland = new THREE.Vector3(x-ox,0,z-oz).normalize();
      assert.ok(p.clone().sub(center).dot(inland) > 30, 'no right-hand rocks in the view of the lake');
      const points = mesh.geometry.getAttribute('position');
      for (let v = 0; v < points.count; v++) {
        const vertex=new THREE.Vector3().fromBufferAttribute(points,v).applyMatrix4(transforms).sub(center);
        assert.ok(vertex.dot(inland) > 18, 'never enter the road corridor');
      }
    }
    rocks.update(route, 4040, 'high');
    assert.equal(mesh.count, 20);
    assert.ok(mesh.instanceMatrix.version > version);
    assert.notEqual(mesh.position.x, local.x);
    rocks.hide();
    assert.equal(mesh.visible, false);
  } finally { rocks.dispose(); }
  assert.equal(scene.children.length, 0);
});
