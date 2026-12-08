import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';
const shader = () => ({uniforms:{},vertexShader:'#include <uv_vertex>',
  fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'});

test('six medium/high road materials reuse one shader and update stable uniform objects',()=>{
 const mat=new MeshStandardMaterial(), original=mat.onBeforeCompile;
 assert.equal(setAtlasRoadSurface(mat,'canyon','medium'),true);
 const s=shader();mat.onBeforeCompile(s,undefined);
 const version=mat.version,tint=s.uniforms.atlasGroundTint.value,from=tint.getHex();
 assert.match(s.fragmentShader,/atlasGrain/);
 assert.match(s.vertexShader,/vAtlasRoadUV *= *uv/);
 for(const id of ['aurora','taipei','alpine','coastal','cosmic']){
  assert.equal(setAtlasRoadSurface(mat,id,'high'),false);
  assert.equal(mat.version,version);
 }
 assert.notEqual(tint.getHex(),from);
 assert.equal(tint,s.uniforms.atlasGroundTint.value);
 assert.equal(setAtlasRoadSurface(mat,'cosmic','low'),true);
 assert.equal(mat.onBeforeCompile,original);
});

test('excluded atlas maps retain exactly their original shader and shader key',()=>{
 const mat=new MeshStandardMaterial(), onBeforeCompile=mat.onBeforeCompile, key=mat.customProgramCacheKey;
 for(const id of ['tokyo','coast','neon','spiral']) assert.equal(setAtlasRoadSurface(mat,id,'high'),false);
 assert.equal(mat.onBeforeCompile,onBeforeCompile);
 assert.equal(mat.customProgramCacheKey,key);
 assert.equal(setAtlasRoadSurface(mat,'taipei','high'),true);
 assert.equal(setAtlasRoadSurface(mat,'tokyo','high'),true);
 assert.equal(mat.onBeforeCompile,onBeforeCompile);
 assert.equal(mat.customProgramCacheKey,key);
});
