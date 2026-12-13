import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial,ShaderLib} from 'three';
import {setAtlasRoadSurface} from '../src/track-atlas-surface.ts';

test('Coastal safety paint follows the original absolute road UV and stays on the seaward shoulder',()=>{
  const mat=new MeshStandardMaterial(),original=mat.onBeforeCompile;
  const compile=()=>{
    const s={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mat.onBeforeCompile(s);
    return s;
  };
  try{
    setAtlasRoadSurface(mat,'coastal','high',-1,NaN,3113);
    const s=compile(),on=s.uniforms.atlasCoastalWetOrigin;
    assert.equal(on.value.y,1);
    assert.match(s.fragmentShader,/float coastalKerbPhase=[^;]+coastalWetStation/);
    assert.match(s.fragmentShader,/fwidth\(coastalKerbPhase\)/);
    assert.match(s.fragmentShader,/smoothstep\(\.96\d*,\.97\d*,atlasUV\.x\)/);
    assert.match(s.fragmentShader,/coastalKerbSpan[\s\S]+smoothstep\(1200\.,1224\.,coastalWetStation\)/);
    assert.match(s.fragmentShader,/coastalKerbSpan[\s\S]+smoothstep\(3020\.,3044\.,coastalWetStation\)/);
    assert.match(s.fragmentShader,/coastalKerbSpan[\s\S]+smoothstep\(4740\.,4764\.,coastalWetStation\)/);
    assert.doesNotMatch(s.fragmentShader,/\bdiscard\s*;/);
    assert.equal(mat.map,null);
    setAtlasRoadSurface(mat,'coastal','medium',-1,NaN,3131);
    assert.deepEqual(on.value.toArray(),[3120,1]);
    setAtlasRoadSurface(mat,'taipei','high',-1,NaN,3131);
    assert.equal(on.value.y,0,'other tracks disable the entire Coastal mask');
    setAtlasRoadSurface(mat,'coastal','low',-1,NaN,3131);
    assert.equal(mat.onBeforeCompile,original,'Low retains original shader');
    setAtlasRoadSurface(mat,'','high',-1,NaN,3131);
    assert.equal(mat.onBeforeCompile,original,'Endless passes empty authored track ID');
  }finally{mat.dispose();}
});
