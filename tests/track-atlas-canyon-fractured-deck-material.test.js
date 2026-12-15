import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CANYON_GAP } from '../src/track-profile-road.ts';

test('Canyon exposes mottled broken concrete only on the 18 existing blocks at both cut ends', () => {
  const scene = new Scene(), route = classicRoadRoute('canyon'), scenery = createClassicTrackScenery(scene);
  try {
    scenery.update('canyon', route, CANYON_GAP.from-12, 'high');
    const mesh = scene.getObjectByName('Canyon broken bridge structure');
    const {geometry, material} = mesh;
    const {color, position, atlasFractureFace, atlasPatinaMask} = geometry.attributes;
    assert.equal(atlasFractureFace?.count, position.count);
    assert.ok(atlasFractureFace.array instanceof Uint8Array, 'one byte for each vertex');
    const bands = atlasFractureFace.array;
    assert.equal(bands.filter(x => x === 1).length, 36, 'only the takeoff gap-facing concrete corners');
    assert.equal(bands.filter(x => x === 2).length, 36, 'only landing-end +Z concrete corners');
    assert.ok(bands.every(x => x===0||x===1||x===2));
    const landing = [];
    for (let i=0;i<geometry.index.count;i+=3) {
      const triplet=[0,1,2].map(j=>geometry.index.getX(i+j));
      if (triplet.some(k=>bands[k]===2)) {
        assert.ok(triplet.every(k=>bands[k]===2), 'landing label must not bleed onto curb, top or neighbouring triangles');
        landing.push(...triplet);
      }
    }
    assert.equal(landing.length, 54, 'only two existing triangles per landing-end face');
    const [startX,startZ]=route.point(CANYON_GAP.from),[endX,endZ]=route.point(CANYON_GAP.to);
    const marked = atlasFractureFace.array.reduce((n, marked, index) => {
      if (marked) {
        assert.equal(atlasPatinaMask.getX(index), 0, 'not a ravine vertex');
        assert.ok(color.getX(index) > .2, 'not reinforcement or a shadow face');
        const x=position.getX(index), z=position.getZ(index);
        const nearStart=Math.hypot(x-startX,z-startZ), nearEnd=Math.hypot(x-endX,z-endZ);
        assert.ok(marked===1 ? nearStart<13&&nearEnd>140 : nearEnd<13&&nearStart>140,'exact bridge end, not just a label count');
      }
      return n + Number(marked>0);
    }, 0);
    assert.equal(marked, 18 * 4, 'the gap-facing side only, not the rest of each box');
    const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\n#include <color_fragment>' };
    material.onBeforeCompile(shader, undefined);
    const strength = shader.uniforms.atlasSandstoneDetail;
    assert.match(shader.fragmentShader, /canyonFractureStrength\s*=\s*atlasSandstoneDetail\s*\*\s*vCanyonFractureFace/);
    assert.match(shader.fragmentShader,/landingCut\s*=\s*step\(1\.5,\s*vCanyonFractureFace\)/);
    assert.match(shader.fragmentShader,/landingCut[^;]*canyonFractureStrength|canyonFractureStrength[^;]*landingCut/);
    assert.match(shader.fragmentShader,/fwidth\(landingPhase\)/);
    assert.match(shader.fragmentShader, /fractureAA[^;]*fwidth\(/);
    assert.match(shader.fragmentShader, /diffuseColor.rgb[^;]*canyonFractureStrength/);
    const immutable={position:position.array.slice(),normal:geometry.attributes.normal.array.slice(),indices:geometry.index.array.slice(),color:color.array.slice()};
    scenery.update('canyon', route, CANYON_GAP.from+30, 'medium');
    assert.equal(strength.value,.65);
    scenery.update('canyon', route, CANYON_GAP.from+30, 'low');
    assert.equal(strength.value, 0);
    assert.equal(mesh.geometry, geometry);
    assert.equal(mesh.material, material);
    assert.ok(!material.transparent && material.depthWrite);
    assert.equal(geometry.groups.length, 0);
    assert.deepEqual(geometry.attributes.position.array,immutable.position);
    assert.deepEqual(geometry.attributes.normal.array,immutable.normal);
    assert.deepEqual(geometry.index.array,immutable.indices);
    assert.deepEqual(geometry.attributes.color.array,immutable.color);
    assert.deepEqual(Object.keys(geometry.attributes).sort(),
      ['atlasFractureFace','atlasPatinaMask','color','normal','position']);
  } finally { scenery.dispose(); }
});
