import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VOLCANIC_CROWN_EDGES, sampleVolcanicRoute } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { createMeasuredCourseScenes } from '../src/measured-course-scenes.ts';
import { VOLCANIC_ID } from '../src/courses/volcanic-crown-race.ts';

test('gallery steam reuses the heat pass, rises from mounted exterior ducts and never writes depth', () => {
  const make = (quality, index = 5) => createVolcanicCrownChunk('ground-2', index, quality);
  const chunks = [make('medium'), make('low'), make('high'), make('medium', 3)];
  const [mid, low, high, outside] = chunks;
  try {
    const effect = chunk => chunk.group.getObjectByName('volcanic-gallery-steam');
    const steam = effect(mid);
    assert.ok(steam && effect(high));
    assert.equal(effect(low), undefined);
    assert.equal(effect(outside), undefined);
    assert.equal(mid.group.getObjectByName('heat-shimmer'), undefined, 'replace rather than add a transparent pass');
    assert.ok(outside.group.getObjectByName('heat-shimmer'));
    assert.equal(steam.material.transparent, true);
    assert.equal(steam.material.depthTest, true);
    assert.equal(steam.material.depthWrite, false);
    assert.equal(steam.material.forceSinglePass, true);
    assert.equal(steam.geometry.getAttribute('position').count, 8);
    const width = VOLCANIC_CROWN_EDGES.find(e => e.id === 'ground-2').width;
    const vertices = steam.geometry.getAttribute('position');
    const duct = mid.group.getObjectByName('left-terrain');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 3);
    for (const [j, s] of [1245, 1365].entries()) {
      const frame = sampleVolcanicRoute('ground-2', s);
      const p = new THREE.Vector3(...frame.point), right = new THREE.Vector3(...frame.right);
      const up = new THREE.Vector3(...frame.up);
      const foot = new THREE.Vector3().fromBufferAttribute(vertices, j * 4)
        .lerp(new THREE.Vector3().fromBufferAttribute(vertices, j * 4 + 1), .5);
      assert.ok(Math.abs(foot.clone().sub(p).dot(up) - 12.2) < .08);
      ray.ray.origin.copy(foot);
      ray.ray.origin.y += 1;
      assert.ok(ray.intersectObject(duct).length, 'visible source begins on the open outlet lip');
      for (let i = j * 4; i < j * 4 + 4; i++) {
        const across = new THREE.Vector3().fromBufferAttribute(vertices, i).sub(p).dot(right);
        assert.ok(across < -width / 2 - 4, 'volume stays on the exterior side of the playable ribbon');
      }
    }
    mid.update(17.5);
    assert.equal(steam.material.uniforms.flowTime.value, 17.5);
    assert.equal(steam.visible, true);
    mid.update(33, true);
    assert.equal(steam.material.uniforms.flowTime.value, 0);
    assert.equal(steam.visible, false);
    mid.update(20, false);
    assert.equal(steam.material.uniforms.flowTime.value, 20);
    assert.equal(steam.visible, true);
    assert.equal(vertices.version, 0, 'motion never re-uploads the static volume geometry');
  } finally {
    chunks.forEach(chunk => chunk.dispose());
  }
});

test('the measured race wrapper reuses the same gallery steam when Low or VFX off is switched back to Medium', () => {
  const scene = new THREE.Scene(), measured = createMeasuredCourseScenes(scene);
  const distance = 4160;
  try {
    // The world maps disabled VFX to Low before forwarding settings to the measured wrapper.
    measured.update(VOLCANIC_ID, distance, 3, false, 'low');
    const chunk = scene.getObjectByName('volcanic-ground-2-5');
    const steam = chunk.getObjectByName('volcanic-gallery-steam');
    const lights = scene.getObjectByName('Volcanic Crown race').children
      .filter(light => light.name === 'pooled-lava-light');
    const intensities = lights.map(light => light.intensity);
    assert.equal(chunk.visible, true);
    assert.equal(steam.visible, false);
    assert.ok(intensities.some(intensity => intensity > 0), 'Low must not disable the existing lava lights');
    measured.update(VOLCANIC_ID, distance, 3, false, 'medium');
    assert.equal(chunk.getObjectByName('volcanic-gallery-steam'), steam);
    assert.equal(steam.visible, true);
    assert.deepEqual(lights.map(light => light.intensity), intensities);
    measured.update(VOLCANIC_ID, distance, 4, true, 'medium');
    assert.equal(steam.visible, false);
    assert.equal(steam.material.uniforms.flowTime.value, 0);
    measured.update(VOLCANIC_ID, distance, 5, false, 'medium');
    assert.equal(steam.visible, true);
    assert.equal(steam.material.uniforms.flowTime.value, 5);
  } finally {
    measured.dispose();
  }
});
