import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkyfallWorld } from '../src/courses/skyfall-world.ts';

const roads = world => world.group.children.flatMap(chunk => chunk.children)
  .filter(node => node.name.endsWith('banked playable road'));

test('Skyfall paints the approach pavement and guides with the shared opaque road material above Low', () => {
  const high = createSkyfallWorld(new THREE.Scene(), 'high');
  const low = createSkyfallWorld(new THREE.Scene(), 'low');
  try {
    const highRoads=roads(high), lowRoads=roads(low);
    assert.ok(highRoads.length>=2);
    assert.equal(highRoads.length,lowRoads.length);
    assert.equal(new Set(highRoads.map(road=>road.material)).size,1);
    const material=highRoads[0].material;
    assert.equal(material.transparent,false);
    assert.equal(material.depthWrite,true);
    assert.equal(material.map,null);
    assert.match(material.customProgramCacheKey(), /skyfall-road-finish/);
    assert.doesNotMatch(lowRoads[0].material.customProgramCacheKey(), /skyfall-road-finish/);
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/fwidth\(skyfallRoadUv.x\)/);
    assert.match(shader.fragmentShader,/roughnessFactor = mix/);
    assert.match(shader.fragmentShader,/float skyReflectedGrazing = pow/);
    assert.match(shader.fragmentShader,/skyfallWetShoulder\s*\*\s*\(1.0 - skyfallFlightDeck\)/,
      'the reflected sky lives on the wet road shoulders, never on the flight deck');
    assert.match(shader.fragmentShader,/reflectedLight\.indirectSpecular\s*\+=/);
    assert.doesNotMatch(shader.fragmentShader,/sampler2D skyfall/);
    assert.equal(shader.uniforms.skyfallFlightDeck.value,0);
    for(const [i,road] of highRoads.entries()){
      const geo=road.geometry,base=lowRoads[i].geometry;
      const uv=geo.getAttribute('uv'),pos=geo.getAttribute('position');
      assert.deepEqual(pos.array,base.getAttribute('position').array);
      assert.equal(uv.count,pos.count);
      assert.equal(base.getAttribute('uv'),undefined);
      for(let k=0;k<uv.count;k+=6) {
        const left=uv.getX(k), right=uv.getX(k+1);
        assert.ok(left>=0 && right<=1 && right>left);
        assert.deepEqual(Array.from({length:6},(_,j)=>uv.getX(k+j)),[left,right,left,right,right,left]);
        if (left>0) assert.equal(left,uv.getX(k-5), 'adjacent strips meet');
        if (right<1) assert.equal(right,uv.getX(k+6), 'adjacent strips meet');
        assert.equal(uv.getY(k),uv.getY(k+1));
        assert.ok(uv.getY(k+2)>uv.getY(k));
      }
    }
    const firstUv = highRoads[0].geometry.getAttribute('uv');
    const secondUv = highRoads[1].geometry.getAttribute('uv');
    const firstStations = [...Array(firstUv.count).keys()].map(i => firstUv.getY(i));
    assert.equal(Math.max(...firstStations), secondUv.getY(0),
      'the playable deck pattern meets at streamed chunk boundaries');
    const apron = firstStations.filter(s => s < 0);
    assert.ok(apron.length > 0, 'only the start mesh includes an apron before station zero');
    assert.ok(firstStations.includes(0) && firstUv.array.at(-1) === 0, 'apron UV meets the start line');
    high.setFocus([{edgeId:'a-air',localS:988}]);
    const flightRoad=high.group.getObjectByName('Skyfall a-air banked playable road');
    assert.ok(flightRoad?.material);
    const flightShader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    flightRoad.material.onBeforeCompile(flightShader);
    assert.equal(flightShader.uniforms.skyfallFlightDeck.value,1);
    assert.notEqual(flightRoad.material,material);
    assert.match(flightShader.fragmentShader,/mix\(\.36, \.64, skyfallFlightDeck\)/);
  } finally { high.dispose(); low.dispose(); }
});
