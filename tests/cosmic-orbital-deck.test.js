import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('orbital deck finish uses the existing UV-anchored road material only at higher quality', () => {
  const material = new MeshStandardMaterial();
  const baseline = material.onBeforeCompile;
  const shader = () => ({ ...ShaderLib.standard, uniforms: {} });
  try {
    assert.equal(setAtlasRoadSurface(material, 'cosmic', 'medium'), true);
    const medium = shader();
    material.onBeforeCompile(medium);
    assert.match(medium.fragmentShader, /float orbitalPlateJoint/);
    assert.match(medium.fragmentShader, /orbitalPlateJoint.*plateFade/);
    assert.match(medium.fragmentShader, /roughnessFactor.*orbitalPlateGloss/);
    assert.ok(medium.uniforms.atlasOrbitalSheen.value > 0);
    const key = material.customProgramCacheKey();
    assert.equal(setAtlasRoadSurface(material, 'cosmic', 'high'), false);
    assert.equal(material.customProgramCacheKey(), key);
    assert.equal(setAtlasRoadSurface(material, 'taipei', 'high'), false);
    assert.equal(medium.uniforms.atlasOrbitalSheen.value, 0);
    assert.equal(setAtlasRoadSurface(material, 'cosmic', 'low'), true);
    assert.equal(material.onBeforeCompile, baseline);
  } finally {
    material.dispose();
  }
});


test('docking deck glints follow absolute streamed metres only on finite Cosmic panels',()=>{
  const material=new MeshStandardMaterial();
  const original=material.onBeforeCompile;
  try {
    assert.equal(setAtlasRoadSurface(material,'cosmic','high',-1,NaN,9517),true);
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.atlasOrbitalDockOrigin, "missing rebased docking origin");
    const state=shader.uniforms.atlasOrbitalDockOrigin.value;
    assert.deepEqual(state.toArray(),[9504,1]);
    assert.match(shader.fragmentShader,/orbitalDockStation\s*=\s*vAtlasRoadUV\.y[^;]*atlasOrbitalDockOrigin\.x/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance[^;]*orbitalDockGlint/);
    assert.equal(setAtlasRoadSurface(material,'cosmic','high',-1,NaN,9567),false);
    assert.deepEqual(state.toArray(),[9552,1]);
    assert.equal(setAtlasRoadSurface(material,'coastal','high',-1,NaN,9567),false);
    assert.deepEqual(state.toArray(),[0,0]);
    assert.deepEqual(shader.uniforms.atlasCoastalWetOrigin.value.toArray(),[9552,1]);
    assert.equal(setAtlasRoadSurface(material,'cosmic','high'),false);
    assert.deepEqual(state.toArray(),[0,0]);
    assert.equal(setAtlasRoadSurface(material,'cosmic','low',-1,NaN,9567),true);
    assert.equal(material.onBeforeCompile,original);
  }finally{material.dispose();}
});

test('orbital service-approach sheen stays on the right of the finite low-gravity deck',()=>{
  const road=new MeshStandardMaterial();
  try{
    setAtlasRoadSurface(road,'cosmic','high',-1,NaN,4120);
    const shader={...ShaderLib.standard,uniforms:{}};
    road.onBeforeCompile(shader);
    const fragment=shader.fragmentShader;
    const state=shader.uniforms.atlasOrbitalDockOrigin.value;
    assert.deepEqual(state.toArray(),[4104,1]);
    assert.match(fragment,/orbitalServiceApproach\s*=\s*smoothstep\(3520\.,3710\.,orbitalStation\)[\s\S]+smoothstep\(4660\.,4880\.,orbitalStation\)/);
    assert.match(fragment,/orbitalServiceSide\s*=\s*smoothstep\(\.65,\.88,vAtlasRoadUV\.x\)/);
    assert.match(fragment,/orbitalServiceSheen\s*=.*orbitalServiceApproach.*orbitalServiceSide.*lamp/);
    assert.match(fragment,/orbitalPlateLight\s*\+=.*orbitalServiceSheen/);
    assert.equal(setAtlasRoadSurface(road,'cosmic','medium'),false);
    assert.deepEqual(state.toArray(),[0,0],'Endless lacks a finite-road anchor');
    assert.equal(setAtlasRoadSurface(road,'cosmic','low',-1,NaN,4120),true);
  }finally{road.dispose();}
});

test('a restrained warm deck streak extends outside the docking entry, not onto the racing line',()=>{
  const road=new MeshStandardMaterial(), original=road.onBeforeCompile;
  try{
    setAtlasRoadSurface(road,'cosmic','high',-1,NaN,9480);
    const shader={...ShaderLib.standard,uniforms:{}};
    road.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/float cosmicDockApron/, 'the existing approach road needs a finite docking apron sheen');
    assert.match(shader.fragmentShader,/cosmicDockApron[^;]*smoothstep\(9460[.],9515[.],orbitalStation\)/);
    assert.match(shader.fragmentShader,/float dockApronRight[^;]*vAtlasRoadUV\.x/);
    assert.match(shader.fragmentShader,/orbitalDockGlint\s*\+=\s*[^;]*cosmicDockApron/);
    const origin=shader.uniforms.atlasOrbitalDockOrigin.value;
    assert.equal(origin.y,1);
    setAtlasRoadSurface(road,'coastal','high',-1,NaN,9480);
    assert.equal(origin.y,0);
    setAtlasRoadSurface(road,'cosmic','medium');
    assert.equal(origin.y,0);
    setAtlasRoadSurface(road,'cosmic','low',-1,NaN,9480);
    assert.equal(road.onBeforeCompile,original);
  }finally{road.dispose();}
});
