import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { applyCanyonRockPatina } from '../src/canyon-rock-patina.ts';

test('masked ravine courses break up under variable erosion without changing distant mesa material',()=>{
  const gorge=new MeshStandardMaterial({vertexColors:true});
  const mesa=new MeshStandardMaterial({vertexColors:true});
  try{
    const s={value:1}, make=()=>({uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader});
    applyCanyonRockPatina(gorge,s,true);applyCanyonRockPatina(mesa,s,false);
    const near=make(),far=make();gorge.onBeforeCompile(near);mesa.onBeforeCompile(far);
    assert.equal(near.uniforms.atlasSandstoneDetail,s);
    assert.match(near.fragmentShader,/float canyonCourseWear\s*=/);
    assert.match(near.fragmentShader,/float canyonMineralBands\s*=.*canyonCourseWear/);
    assert.match(near.fragmentShader,/vCanyonPatinaMask/);
    assert.match(near.fragmentShader,/float canyonBandFilter\s*=\s*1\.-smoothstep\(\.22,1\.12,canyonPhaseAA\)/);
    assert.match(near.fragmentShader,/canyonMineralBands\s*=.*canyonCourseWear\s*\*\s*canyonBandFilter/);
    assert.doesNotMatch(far.fragmentShader,/canyonBandFilter/);
    assert.doesNotMatch(far.fragmentShader,/canyonCourseWear/);
    assert.match(far.fragmentShader,/canyonNaturalStone/);
    assert.equal(gorge.transparent,false);
    assert.equal(gorge.map,null);
  }finally{gorge.dispose();mesa.dispose();}
});
