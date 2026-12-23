import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VOLCANIC_CROWN_COURSE_GRAPH as GRAPH, VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { RACE_CAMERA } from '../src/race-camera.ts';

const halfOf = id => VOLCANIC_CROWN_EDGES.find(e => e.id === id).width / 2;
const VIEW = 1500, GROUND = /terrain|physical-road|foundation|lava-river/;
const at = (f, side, up) => new THREE.Vector3(...f.point.map((v, k) => v + side * f.right[k] + up * f.up[k]));

/** Every ground chunk with points 1 m below its own drawn outer rim. */
const chunks = GRAPH.groundRoute.flatMap(id => Array.from({ length: Math.ceil(volcanicEdgeLength(id) / 240) }, (_, i) => {
  const from = i * 240, to = Math.min(volcanicEdgeLength(id), from + 240), rim = [];
  const { group } = createVolcanicCrownChunk(id, i, 'medium');
  group.updateMatrixWorld(true);
  for (const side of [-1, 1]) for (let s = from; s <= to; s += 24) {
    const [out, down] = side < 0 ? [50, 19] : /ground-[456]$/.test(id) ? [71, 22.6] : [58, 18];
    rim.push({ id, side, s, p: at(sampleVolcanicRoute(id, s), side * (halfOf(id) + out - .5), -down - 1) });
  }
  return { id, i, from, to, rim, middle: at(sampleVolcanicRoute(id, (from + to) / 2), 0, 0), meshes: group.children.filter(o => o.isMesh && GROUND.test(o.name)) };
}));
const bedOf = chunk => chunk.meshes.find(m => m.name === 'basalt-road-foundation').geometry;

/** Rim points with open sky below them, seen from the normal chase camera at a race distance. */
function openRims(metres, view, aspect) {
  let edge = 0, s = metres;
  while (s > volcanicEdgeLength(GRAPH.groundRoute[edge])) s -= volcanicEdgeLength(GRAPH.groundRoute[edge++]);
  const f = sampleVolcanicRoute(GRAPH.groundRoute[edge], s), camera = RACE_CAMERA[view];
  const eye = at(f, 0, camera.height).addScaledVector(new THREE.Vector3(...f.forward), -camera.back);
  const near = chunks.filter(c => c.middle.distanceTo(eye) < VIEW + 200), meshes = near.flatMap(c => c.meshes);
  const ray = new THREE.Raycaster(), wide = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect, open = [];
  let seen = 0;
  for (const { id, side, s: along, p } of near.flatMap(c => c.rim)) {
    const d = p.clone().sub(eye), ahead = d.x * f.forward[0] + d.z * f.forward[2];
    if (ahead < 40 || eye.distanceTo(p) > VIEW || Math.abs(d.x * f.right[0] + d.z * f.right[2]) > ahead * wide) continue;
    seen++;
    for (let y = p.y; y > -400; y -= 8) {
      ray.set(eye, new THREE.Vector3(p.x, y, p.z).sub(eye).normalize());
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) { open.push(`${id} ${along} ${side < 0 ? 'left' : 'right'} y ${Math.round(y)}`); break; }
      if (hit.distance < eye.distanceTo(p) - 60) break; // nearer ground hides everything lower
    }
  }
  return { seen, open };
}

test('no far ground edge hangs over open sky in the normal chase view', () => {
  const found = [];
  for (const metres of [6250, 11321, 14500]) for (const [view, aspect] of [['chase', 16 / 9], ['chasePortrait', 390 / 844]]) {
    const { seen, open } = openRims(metres, view, aspect);
    assert.ok(seen > 10, `${metres} ${view}: ${seen} rim points in view`);
    if (open.length) found.push(`${metres} m ${view}: ${open.length} of ${seen} open, first ${open[0]}`);
  }
  assert.deepEqual(found, []);
});

test('the skirt is part of the opaque foundation draw and keeps clear of every road, branch and flight corridor', () => {
  const routes = VOLCANIC_CROWN_EDGES.flatMap(e => Array.from({ length: Math.floor(volcanicEdgeLength(e.id) / 4) + 1 }, (_, i) => ({ id: e.id, s: i * 4, half: e.width / 2, p: sampleVolcanicRoute(e.id, i * 4).point })));
  let least = { clear: Infinity };
  for (const chunk of chunks) {
    const bed = bedOf(chunk), { skirt } = bed.userData, name = `${chunk.id} chunk ${chunk.i}`;
    assert.ok(skirt, `${name}: the ground has a skirt`);
    const p = bed.attributes.position, index = bed.index, triangles = (skirt.end - skirt.index) / 3;
    assert.equal(p.count, bed.attributes.uv.count);
    assert.ok(triangles <= 60, `${name}: ${triangles} triangles`);
    assert.equal(chunk.meshes.filter(m => m.name === 'basalt-road-foundation').length, 1);
    assert.equal(chunk.meshes.find(m => m.name === 'basalt-road-foundation').material.transparent, false);
    for (let i = skirt.index; i < skirt.end; i += 3) {
      const corners = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, index.getX(i + k)));
      const top = Math.max(...corners.map(c => c.y));
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) for (const t of [0, .5]) {
        const q = corners[a].clone().lerp(corners[b], t);
        // The wall reaches down without end, so only a corridor wholly above its top may cross it.
        for (const r of routes) {
          if (r.p[1] - 2 > top) continue;
          const clear = Math.hypot(r.p[0] - q.x, r.p[2] - q.z) - r.half;
          if (clear < least.clear) least = { clear, name, route: `${r.id} @ ${r.s}` };
        }
      }
    }
  }
  assert.ok(least.clear > 28, `${least.name}: ${least.clear.toFixed(1)} m from the road edge of ${least.route}`);
});

test('the wall has almost no height where its chunk streams in, so it never pops up', () => {
  const { material } = chunks[0].meshes.find(m => m.name === 'basalt-road-foundation');
  assert.equal(material.customProgramCacheKey(), 'volcanic-ground-skirt-v1');
  const shader = { vertexShader: '#include <begin_vertex>' };
  material.onBeforeCompile(shader);
  const [near, far] = shader.vertexShader.match(/smoothstep\(([\d.]+), ([\d.]+)/).slice(1).map(Number);
  // The race shows a chunk when its middle is 1,500 m plus the chunk's radius away.
  const eye = 1500;
  let feet = 0;
  for (const chunk of chunks) {
    const { attributes: { position, uv }, userData: { skirt } } = bedOf(chunk);
    for (let i = 0; i < skirt.vertex; i++) assert.ok(uv.getX(i) >= 0, 'only a foot of the wall may move');
    for (let i = skirt.vertex; i < position.count; i++) {
      if (uv.getX(i) > -.5) continue;
      feet++;
      const left = uv.getY(i) * (1 - THREE.MathUtils.smoothstep(eye, near, far));
      assert.ok(left < uv.getY(i) * .02, `${chunk.id} chunk ${chunk.i}: ${left.toFixed(1)} m of wall appears at once`);
      assert.ok(Math.abs(position.getY(i) + 240) < .001 && uv.getY(i) > 0, 'the foot rises to its own rim');
    }
  }
  assert.ok(feet > 500 && near >= 400, 'full height long before the wall is close');
});
