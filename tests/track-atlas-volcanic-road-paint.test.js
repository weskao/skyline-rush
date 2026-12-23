import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVolcanicCrownChunk, VOLCANIC_CHUNK_METERS } from '../src/courses/volcanic-crown-scene.ts';
import { VOLCANIC_CROWN_COURSE_GRAPH, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';

test('Volcanic paint is baked into the opaque road shader at all tiers, with continuous main-route distance', () => {
  const worlds = [
    createVolcanicCrownChunk('ground-0', 5, 'low'),
    createVolcanicCrownChunk('ground-0', 6, 'medium'),
    createVolcanicCrownChunk('ground-1', 0, 'high'),
  ];
  try {
    const roads = worlds.map(w => w.group.getObjectByName('physical-road'));
    const values = roads.map(road => {
      assert.equal(road.material.transparent, false);
      assert.equal(road.material.depthWrite, true);
      const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} };
      road.material.onBeforeCompile(shader, null);
      assert.match(shader.vertexShader, /volcanicRoadUv = uv/);
      assert.match(shader.fragmentShader, /diffuseColor\.rgb = mix\(diffuseColor\.rgb, volcanicPaintColor, volcanicPaint\)/);
      assert.match(shader.fragmentShader, /fwidth\(volcanicRoadUv\)/);
      assert.match(road.material.customProgramCacheKey(), /volcanic-road/);
      return shader.fragmentShader;
    });
    assert.equal(values[0], values[1], 'Low and Medium retain the same driving cues');
    assert.equal(values[1], values[2], 'High does not add another material');
    const uvs = roads.map(road => road.geometry.getAttribute('uv'));
    assert.equal(uvs[0].getY(uvs[0].count - 1), uvs[1].getY(0));
    assert.equal(uvs[1].getY(uvs[1].count - 1), uvs[2].getY(0));
    assert.ok(Math.abs(uvs[2].getY(0) * 240 - volcanicEdgeLength('ground-0')) < .001);
  } finally { worlds.forEach(world => world.dispose()); }
});

// Route joins turn the cross-section up to 6 degrees per 4 m row; two triangles per row then bend the painted u=.5 line.
test('the painted centre line follows the lane divider through every route join', () => {
  for (const edge of VOLCANIC_CROWN_COURSE_GRAPH.groundRoute) {
    const last = Math.ceil(volcanicEdgeLength(edge) / VOLCANIC_CHUNK_METERS) - 1;
    for (const index of new Set([0, last])) {
      const chunk = createVolcanicCrownChunk(edge, index, 'low');
      try {
        const { index: { array }, attributes: { position, uv } } = chunk.group.getObjectByName('physical-road').geometry;
        const rows = Math.ceil((Math.min(volcanicEdgeLength(edge), (index + 1) * VOLCANIC_CHUNK_METERS) - index * VOLCANIC_CHUNK_METERS) / 4);
        const centre = Array.from({ length: rows + 1 }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, 2 * i)
          .lerp(new THREE.Vector3().fromBufferAttribute(position, 2 * i + 1), .5));
        const v0 = uv.getY(0), dv = uv.getY(2) - v0, a = new THREE.Vector3(), b = new THREE.Vector3();
        for (let t = 0; t < array.length; t += 3) for (let k = 0; k < 3; k++) {
          const p = array[t + k], q = array[t + (k + 1) % 3], up = uv.getX(p), uq = uv.getX(q);
          if (up === uq || (up - .5) * (uq - .5) > 0) continue;
          const at = (.5 - up) / (uq - up);
          const painted = a.fromBufferAttribute(position, p).lerp(b.fromBufferAttribute(position, q), at);
          const row = Math.min(rows - 1, Math.max(0, Math.floor((uv.getY(p) + (uv.getY(q) - uv.getY(p)) * at - v0) / dv + 1e-3)));
          const off = new THREE.Line3(centre[row], centre[row + 1]).closestPointToPoint(painted, true, new THREE.Vector3()).distanceTo(painted);
          assert.ok(off < .06, `${edge}/${index} row ${row}: painted centre ${off.toFixed(3)} m off the divider`);
        }
      } finally { chunk.dispose(); }
    }
  }
});
