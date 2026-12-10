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

test('gallery roof lip is held by exterior basalt ribs but leaves the playable and aerial corridor open', () => {
  const edge = 'ground-2', index = 5;
  const chunk = createVolcanicCrownChunk(edge, index, 'medium');
  try {
    const left = chunk.group.getObjectByName('left-terrain');
    const right = chunk.group.getObjectByName('right-terrain');
    const surfaces = [left, right];
    const probe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 13);
    const run = (station, lateral) => {
      const f = sampleVolcanicRoute(edge, station);
      probe.ray.origin.set(...f.point)
        .addScaledVector(new THREE.Vector3(...f.right), lateral)
        .addScaledVector(new THREE.Vector3(...f.up), 25);
      return probe.intersectObjects(surfaces).at(0)?.distance;
    };
    for (const s of [1215, 1245, 1275, 1305, 1335, 1365, 1395, 1425]) {
      const top = run(s, -16.5);
      assert.ok(top > 8.5 && top < 11.5, 'segmented basalt overhang reaches the outside shoulder');
      for (const lane of [-14, -7, 0, 7, 14]) {
        assert.equal(run(s, lane), undefined, 'no upper terrain in any playable lane or flight column');
      }
    }
    // The slope retains the same mesh and material; no canopy-only draw.
    assert.equal(chunk.group.children.filter(m => /terrain|canopy|overhang/.test(m.name)).length, 2);
  } finally { chunk.dispose(); }
});

test('the final gallery bay has rooted exterior steam without covering the outgoing road', () => {
  const edge = 'ground-2';
  const exit = createVolcanicCrownChunk(edge, 7, 'medium');
  const low = createVolcanicCrownChunk(edge, 7, 'low');
  const next = createVolcanicCrownChunk('ground-3', 0, 'medium');
  const find = (chunk, name) => chunk.group.getObjectByName(name);
  try {
    const plume = find(exit, 'volcanic-gallery-steam');
    assert.ok(plume, 'the last partial chunk continues both duct outlets');
    assert.equal(find(exit, 'heat-shimmer'), undefined);
    assert.equal(find(next, 'volcanic-gallery-steam'), undefined);
    assert.equal(find(low, 'volcanic-gallery-steam'), undefined);
    const width = VOLCANIC_CROWN_EDGES.find(e => e.id === edge).width;
    const left = find(exit, 'left-terrain'), right = find(exit, 'right-terrain');
    assert.equal(exit.group.children.filter(o => o.name.endsWith('-terrain')).length, 2);
    const verts = plume.geometry.getAttribute('position');
    assert.equal(verts.count, 8);
    for (const [i, s] of [1725, 1845].entries()) {
      const frame = sampleVolcanicRoute(edge, s);
      const origin = new THREE.Vector3(...frame.point), across = new THREE.Vector3(...frame.right);
      const up = new THREE.Vector3(...frame.up);
      const foot = new THREE.Vector3().fromBufferAttribute(verts, i * 4)
        .lerp(new THREE.Vector3().fromBufferAttribute(verts, i * 4 + 1), .5);
      const down = new THREE.Vector3(0, -1, 0);
      const ray = new THREE.Raycaster(foot.clone().addScaledVector(up, 1), down, 0, 3);
      assert.ok(ray.intersectObject(left).length, 'steam attaches to an actual pipe outlet');
      assert.ok(Math.abs(foot.sub(origin).dot(across) + width / 2 + 10.6) < .08);
      for (const lane of [-width / 2, 0, width / 2]) {
        ray.ray.origin.copy(origin).addScaledVector(across, lane).addScaledVector(up, 25);
        ray.far = 14;
        assert.deepEqual(ray.intersectObjects([left, right]), [], 'keep every road edge and flight column open');
      }
    }
  } finally { [exit, low, next].forEach(chunk => chunk.dispose()); }
});

test('the measured gallery exit packs both opaque shoulders into one existing terrain draw', () => {
  const scene = new THREE.Scene(), measured = createMeasuredCourseScenes(scene);
  const authored = createVolcanicCrownChunk('ground-2', 7);
  try {
    measured.update(VOLCANIC_ID, 4710, 3, false, 'high');
    const exit = scene.getObjectByName('volcanic-ground-2-7');
    const terrain = exit.children.filter(o => o.name.endsWith('-terrain'));
    assert.equal(terrain.length, 1, 'the visible vent must not cost an extra draw at the exit');
    assert.equal(terrain[0].material.transparent, false);
    const reference = ['left-terrain', 'right-terrain'].map(name => authored.group.getObjectByName(name));
    for (const name of ['position', 'color', 'normal']) {
      const expected = reference.flatMap(mesh => Array.from(mesh.geometry.getAttribute(name).array));
      assert.deepEqual(Array.from(terrain[0].geometry.getAttribute(name).array), expected);
    }
  } finally { measured.dispose(); authored.dispose(); }
});
