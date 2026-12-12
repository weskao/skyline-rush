import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('the shared road material ties recessed Hyperdrive deck glints to the finite tunnel and light phase',()=>{
  const road=new MeshStandardMaterial(), raw=road.onBeforeCompile;
  try{
    const tunnel=RACE_TRACKS.cosmic.sections.find(s=>s.type==='boost-tunnel');
    assert.ok(tunnel);
    setAtlasRoadSurface(road,'cosmic','high',-1,NaN,tunnel.from+130);
    const shader={...ShaderLib.standard,uniforms:{}};
    road.onBeforeCompile(shader);
    const frag=shader.fragmentShader;
    assert.match(frag,new RegExp('hyperdriveFrom\\s*=\\s*'+tunnel.from.toFixed(1).replace('.','\\.')));
    assert.match(frag,new RegExp('hyperdriveTo\\s*=\\s*'+tunnel.to.toFixed(1).replace('.','\\.')));
    assert.match(frag,/hyperdriveBay\s*=\s*abs\(mod\(orbitalStation\s*-\s*hyperdriveFrom,\s*24\.\)\s*-\s*12\.\)/);
    assert.match(frag,/totalEmissiveRadiance\s*\+=.*hyperdriveGlint/);
    const cacheKey=road.customProgramCacheKey();
    const finite=shader.uniforms.atlasOrbitalDockOrigin.value;
    assert.equal(finite.y,1);
    assert.equal(setAtlasRoadSurface(road,'cosmic','medium'),false);
    assert.equal(finite.y,0,'no absolute origin is supplied by Endless');
    assert.equal(road.customProgramCacheKey(),cacheKey);
    assert.equal(setAtlasRoadSurface(road,'coastal','high',-1,NaN,tunnel.from),false);
    assert.equal(finite.y,0);
    assert.equal(setAtlasRoadSurface(road,'cosmic','low',-1,NaN,tunnel.from),true);
    assert.equal(road.onBeforeCompile,raw);
  }finally{road.dispose();}
});
