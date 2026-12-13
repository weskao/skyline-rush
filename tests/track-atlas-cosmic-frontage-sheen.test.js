import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('the first orbital station washes the shared opaque deck without touching the center or rebasing phase',()=>{
  const mat=new MeshStandardMaterial(),original=mat.onBeforeCompile;
  try {
    setAtlasRoadSurface(mat,'cosmic','high',0,NaN,1572);
    const shader={...ShaderLib.standard,uniforms:{}};
    mat.onBeforeCompile(shader,undefined);
    const f=shader.fragmentShader;
    assert.match(f,/orbitalDockStation\s*=\s*vAtlasRoadUV.y\s*\*\s*24\.0\s*\+\s*atlasOrbitalDockOrigin.x/);
    assert.match(f,/float frontageSpan[^;]*smoothstep\(1230\.,1380\.,orbitalStation\)[^;]*smoothstep\(1900\.,2080\.,orbitalStation\)/);
    assert.match(f,/float frontageFlank[^;]*smoothstep\(\.43,\.64,flank\)/);
    assert.match(f,/float frontageSheen[^;]*frontageSpan[^;]*frontageFlank[^;]*frontagePulse/);
    assert.match(f,/diffuseColor.rgb[^;]+frontageSheen/);
    assert.equal(mat.transparent,false);
    assert.equal(mat.map,null);
    const oldKey=mat.customProgramCacheKey();
    setAtlasRoadSurface(mat,'cosmic','high',0,NaN,1584);
    assert.equal(mat.customProgramCacheKey(),oldKey);
    assert.equal(shader.uniforms.atlasOrbitalDockOrigin.value.x,1584);
    setAtlasRoadSurface(mat,'cosmic','high');
    assert.equal(shader.uniforms.atlasOrbitalDockOrigin.value.y,0);
    assert.equal(setAtlasRoadSurface(mat,'cosmic','low',0,NaN,1584),true);
    assert.equal(mat.onBeforeCompile,original);
  }finally{mat.dispose();}
});
