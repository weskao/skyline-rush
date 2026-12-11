import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, PlaneGeometry } from 'three';
import * as ice from '../src/courses/frostbite-waterfall.ts';

test('linked glacier shoulders mark only their original ground surface for cyan fracture bands',()=>{
  const plane=new PlaneGeometry(24,24,2,2);
  const base=new MeshStandardMaterial({vertexColors:true});
  const before=Array.from(plane.attributes.position.array);
  try{
    assert.equal(typeof ice.markFrostbiteSlopeStrata,'function');
    const uv=plane.attributes.uv;
    const oldV=Array.from({length:uv.count},(_,i)=>uv.getY(i));
    ice.markFrostbiteSlopeStrata(plane);
    assert.deepEqual(Array.from(plane.attributes.position.array),before);
    for(let i=0;i<uv.count;i++){
      assert.ok(uv.getX(i)>=-2&&uv.getX(i)<=-1);
      assert.equal(uv.getY(i),oldV[i]);
    }
    const sceneMaterial=ice.frostbiteWaterfallStrata(base);
    const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'};
    try {
      sceneMaterial.onBeforeCompile(shader,undefined);
      assert.match(shader.vertexShader,/atlasSlopeUp = normal\.y/);
      assert.match(shader.fragmentShader,/atlasCurtainUV\.x < -\.9/);
      assert.match(shader.fragmentShader,/smoothstep\(\.70,\.96,atlasSlopeUp\)/);
      assert.match(shader.fragmentShader,/fwidth\(slopeVein\)/);
      assert.match(shader.fragmentShader,/if \(exposedCliff > 0\.0\)/);
      assert.match(shader.fragmentShader,/if \(exposedCurtain > 0\.0\)/);
    } finally{sceneMaterial.dispose();}
  } finally{plane.dispose();base.dispose();}
});
