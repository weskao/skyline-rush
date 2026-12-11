import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Raycaster, Vector3 } from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { sampleVolcanicRoute, VOLCANIC_CROWN_EDGES } from '../src/courses/volcanic-crown.ts';

const backingColours = new Set(['211a1b', '2d2221', '42302b']);
function backingFaceCount(terrain) {
  const source = terrain.geometry.getAttribute('color');
  const color = new Color();
  let faces = 0;
  for (let i = 0; i < source.count; i += 3) {
    color.fromBufferAttribute(source,i);
    if (!backingColours.has(color.getHexString())) continue;
    for (const j of [1,2]) assert.equal(color.fromBufferAttribute(source,i+j).getHexString(),
      color.fromBufferAttribute(source,i).getHexString(),'facets keep an editable material swatch');
    faces++;
  }
  return faces;
}

test('steam gallery backs the cold bank in the existing opaque terrain batch and keeps the road and hot bank open',()=>{
  const edge = 'ground-2';
  const high = createVolcanicCrownChunk(edge, 5, 'high');
  const low = createVolcanicCrownChunk(edge, 5, 'low');
  const end = createVolcanicCrownChunk(edge, 7, 'medium');
  const half = VOLCANIC_CROWN_EDGES.find(e=>e.id===edge).width/2;
  const left = chunk => chunk.group.getObjectByName('left-terrain');
  try {
    const solid = left(high);
    const faces = backingFaceCount(solid);
    assert.ok(faces === 8 * 12, 'editable low-poly strata must back the original ribs');
    assert.equal(backingFaceCount(left(low)),faces,'static silhouettes do not flicker during quality switches');
    assert.equal(backingFaceCount(high.group.getObjectByName('right-terrain')),0);
    assert.ok(backingFaceCount(left(end)) < faces,'retaining rock recedes before the gallery exit');
    assert.equal(high.group.children.filter(o=>o.name.endsWith('-terrain')).length,2);
    assert.ok(solid.material.depthWrite && !solid.material.transparent && solid.material.vertexColors);

    const ray = new Raycaster(undefined, new Vector3(0,-1,0), 0, 17);
    for (let s=1201;s<1440;s+=3) {
      const frame=sampleVolcanicRoute(edge,s);
      for(const x of [-half,0,half]) {
        ray.ray.origin.set(...frame.point).addScaledVector(new Vector3(...frame.right),x)
          .addScaledVector(new Vector3(...frame.up),25);
        assert.equal(ray.intersectObject(solid).length,0,'no rock above the full road or flight corridor');
      }
    }
  } finally { [high,low,end].forEach(chunk=>chunk.dispose()); }
});
