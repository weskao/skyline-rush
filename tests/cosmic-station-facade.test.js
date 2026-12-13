import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshStandardMaterial } from 'three';
import { createCosmicDockingRail } from '../src/cosmic-docking-rail.ts';

test('only finite medium and high station façades get recessed warm lighting, with unchanged bounds and instances',()=>{
  const base=new MeshStandardMaterial({color:'#fafbff'});
  const station=(low,finite)=>createCosmicDockingRail(400,500,low,base,finite).children[0];
  try {
    const detailed=station(false,true), legacy=station(false,false), low=station(true,true);
    assert.notEqual(detailed.material,base);
    assert.equal(station(false,true).material,detailed.material);
    assert.equal(legacy.material,base);
    assert.equal(low.material,base);
    assert.equal(detailed.geometry,legacy.geometry);
    assert.equal(detailed.count,legacy.count);
    const a=new Matrix4(),b=new Matrix4();
    for(let i=0;i<detailed.count;i++){
      detailed.getMatrixAt(i,a);legacy.getMatrixAt(i,b);
      assert.deepEqual(a.elements,b.elements);
    }
    assert.equal(detailed.material.transparent,false);
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    detailed.material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/vColor\.r-vColor\.b/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=/);
    assert.match(shader.vertexShader,/vOrbitalStationLocal\s*=\s*position/);
    assert.match(shader.fragmentShader,/fwidth\(stationBayCoordinate\)/,
      'world-scale panel seams must filter rather than flicker between distance samples');
    assert.match(shader.fragmentShader,/stationServiceBay\s*=\s*stationSide\s*\*\s*\(1\.\s*-\s*warmLens\)/,
      'the recessed upper panels must not tint the original warm strips');

  }finally{base.dispose();}
});
