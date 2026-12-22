import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { sampleVolcanicRoute, VOLCANIC_CROWN_EDGES, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

test('the first two volcanic sectors reuse the opaque shoulder batches for grounded basalt joints', () => {
  for (const edge of ['ground-0', 'ground-1']) {
    const length = volcanicEdgeLength(edge);
    for (let chunk = 0; chunk * 240 < length; chunk++) {
      const from = chunk * 240, to = Math.min(length, from + 240);
      const world = createVolcanicCrownChunk(edge, chunk, 'low');
      try {
        const names = ['left-terrain', 'right-terrain'];
        const walls = names.map(n => world.group.getObjectByName(n));
        const released = [0, 0];
        for (const [i, wall] of walls.entries()) {
          assert.equal(wall.material.transparent, false);
          assert.equal(wall.material.vertexColors, true);
          const p = wall.geometry.getAttribute('position');
          const c = wall.geometry.getAttribute('color');
          assert.equal(p.count, c.count);
          assert.ok(p.count > 150, 'jointed rock should be part of the shoulder buffer');
          assert.ok(p.count < 2300, 'bounded static geometry per shoulder');
          const range = new Set(Array.from(c.array).map(x => x.toFixed(3)));
          assert.ok(range.size > 12, 'broken crowns and mineral seams should vary in value');
          const firstCap = Math.ceil((to - from) / 4) * 6 + 72;
          const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(p, wall.geometry.index.getX(firstCap + j)));
          const upward = triangle[1].sub(triangle[0]).cross(triangle[2].sub(triangle[0]));
          assert.ok(upward.dot(new THREE.Vector3(...sampleVolcanicRoute(edge, from).up)) > 0);
          wall.geometry.addEventListener('dispose', () => released[i]++);
        }
        world.dispose();
        world.dispose();
        assert.deepEqual(released, [1, 1]);
      } finally { world.dispose(); }
      const geometry = createVolcanicCrownChunk(edge, chunk, 'medium');
      try {
        const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(), 0, 1);
        const meshes = ['left-terrain', 'right-terrain'].map(n => geometry.group.getObjectByName(n));
        for (let s = from; s <= to; s += 2) {
          const f = sampleVolcanicRoute(edge, s);
          const point = new THREE.Vector3(...f.point), right = new THREE.Vector3(...f.right), up = new THREE.Vector3(...f.up);
          ray.ray.direction.copy(up).negate();
          for (const lane of [-16, -8, 0, 8, 16]) {
            ray.ray.origin.copy(point).addScaledVector(right, lane).addScaledVector(up, .75);
            assert.equal(ray.intersectObjects(meshes).length, 0, `${edge} @ ${s}, lane ${lane}`);
          }
        }
      } finally { geometry.dispose(); }
    }
  }
  const later = createVolcanicCrownChunk('ground-2', 1, 'low');
  try { assert.equal(later.group.getObjectByName('left-terrain').material.vertexColors, false); }
  finally { later.dispose(); }
});

test('middle volcanic ridge grows a sparse left silhouette without replacing its molten right bank',()=>{
 for(const edge of ['ground-4','ground-5','ground-6']){
  const slice=createVolcanicCrownChunk(edge,1,'high');
  try{
   const left=slice.group.getObjectByName('left-terrain'), right=slice.group.getObjectByName('right-terrain');
   const lava=slice.group.getObjectByName('lava-river');
   const p=left.geometry.attributes.position;
   assert.ok(left.material.vertexColors&&right.material.vertexColors);
   assert.ok(lava?.isMesh && !left.material.transparent);
   assert.equal(slice.group.children.filter(n=>n.name==='left-terrain').length,1);
   // Original 61 × 2 road shoulder vertices stay in place; added jointed rock is sparse.
   assert.ok(p.count>165&&p.count<470);
   assert.equal(p.count,left.geometry.attributes.color.count);
   const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,15);
   for(let s=245;s<475;s+=8){
    const f=sampleVolcanicRoute(edge,s), right=new THREE.Vector3(...f.right),up=new THREE.Vector3(...f.up);
    ray.ray.direction.copy(up).negate();
    for(const x of [-12,-7.5,0,7.5]){
     ray.ray.origin.fromArray(f.point).addScaledVector(right,x).addScaledVector(up,12);
     assert.equal(ray.intersectObject(left,false).length,0);
    }
   }
  } finally {slice.dispose();}
 }
});

test('middle basalt crowns lean away from the road and taper into fractured crests', () => {
  const edge = 'ground-5';
  const slice = createVolcanicCrownChunk(edge, 1, 'high');
  try {
    const p = slice.group.getObjectByName('left-terrain').geometry.attributes.position;
    const baseCount = 61 * 2;
    const average = (offset) => {
      const center = new THREE.Vector3();
      for (let j = 0; j < 6; j++) center.add(new THREE.Vector3().fromBufferAttribute(p, offset + j));
      return center.multiplyScalar(1 / 6);
    };
    const f = sampleVolcanicRoute(edge, 360);
    const right = new THREE.Vector3(...f.right);
    const lean = [];
    for (let i = baseCount; i < p.count; i += 18) {
      const foot = average(i), crown = average(i + 12);
      lean.push(-crown.clone().sub(foot).dot(right));
      const radius = (offset, center) => Math.max(...Array.from({length: 6}, (_, j) =>
        new THREE.Vector3().fromBufferAttribute(p, offset + j).distanceTo(center)));
      assert.ok(radius(i + 12, crown) < radius(i, foot) * .68, 'crest must converge');
    }
    assert.ok(lean.length >= 3 && lean.every(value => value > 1.7), 'ridge must incline out from traffic');
    assert.ok(Math.max(...lean) - Math.min(...lean) >= 1.0, 'not a row of identical fence posts');
  } finally { slice.dispose(); }
});

test('the basalt ridge carries on from the steam gallery exit to the lava shelf, clear of every route', () => {
  const edge = 'ground-3', length = volcanicEdgeLength(edge);
  const routes = VOLCANIC_CROWN_EDGES.flatMap(({ id, width }) => {
    const end = volcanicEdgeLength(id), steps = Math.ceil(end / 10);
    return Array.from({ length: steps + 1 }, (_, i) => ({ half: width / 2, point: sampleVolcanicRoute(id, end * i / steps).point }));
  });
  for (let chunk = 0; (chunk + 1) * 240 < length; chunk++) {
    const slice = createVolcanicCrownChunk(edge, chunk, 'low');
    try {
      const wall = slice.group.getObjectByName('left-terrain'), p = wall.geometry.attributes.position;
      assert.equal(wall.material.transparent, false);
      const { point } = sampleVolcanicRoute(edge, chunk * 240 + 120);
      let crowns = 0;
      for (let i = 122; i < p.count; i += 18) {
        if (Math.max(...[12, 13, 14, 15, 16, 17].map(k => p.getY(i + k))) > point[1] + 4) crowns++;
        for (let k = 0; k < 18; k++) for (const r of routes)
          assert.ok(Math.hypot(p.getX(i + k) - r.point[0], p.getZ(i + k) - r.point[2]) > r.half + 12);
      }
      assert.ok(crowns >= 3, `${edge} chunk ${chunk}: ${crowns} crowns break the horizon`);
    } finally { slice.dispose(); }
  }
});
