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

test('Canyon shoulder dust can drift or freeze in the existing opaque asphalt program',()=>{
 const mat=new MeshStandardMaterial(), original=mat.onBeforeCompile;
 assert.equal(setAtlasRoadSurface(mat,'canyon','high',2),true);
 const s=shader();mat.onBeforeCompile(s,undefined);
 const version=mat.version,uniform=s.uniforms.atlasRoadDustClock;
 assert.equal(uniform?.value,2);
 assert.match(s.fragmentShader,/atlasEdge[^;]*\*atlasRoadStyle.y\*atlasDust/);
 assert.equal(setAtlasRoadSurface(mat,'canyon','high',3),false);
 assert.equal(uniform.value,3);
 assert.equal(mat.version,version);
 setAtlasRoadSurface(mat,'canyon','medium',0);
 assert.equal(uniform.value,0,'reduced motion holds the dust pattern at a stable reference phase');
 setAtlasRoadSurface(mat,'aurora','high',4);
 assert.equal(uniform.value,-1,'other road surface profiles do not animate this layer');
 assert.equal(setAtlasRoadSurface(mat,'canyon','low',5),true);
 assert.equal(mat.onBeforeCompile,original);
 assert.equal(mat.transparent,false);
});

test('Canyon rubber wear follows finite ribbon UVs without another material or shader variant',()=>{
 const mat=new MeshStandardMaterial(), original=mat.onBeforeCompile;
 setAtlasRoadSurface(mat,'canyon','high',0);
 const s=shader();mat.onBeforeCompile(s,undefined);
 const wear=s.uniforms.atlasRoadTireWear, version=mat.version, key=mat.customProgramCacheKey();
 assert.ok(wear.value>=.20 && wear.value<=.40);
 assert.match(s.fragmentShader,/atlasWearPhase\s*=\s*vAtlasRoadUV.y\s*\*\s*\.125/);
 assert.match(s.fragmentShader,/fwidth\(vAtlasRoadUV.x\)/);
 for(const id of ['aurora','alpine','cosmic','dune-weathered-pavement']){
  assert.equal(setAtlasRoadSurface(mat,id,'high'),false);
  assert.equal(wear.value,0);
  assert.equal(mat.customProgramCacheKey(),key);
  assert.equal(mat.version,version);
 }
 setAtlasRoadSurface(mat,'canyon','medium',-1);
 assert.ok(wear.value>0,'the wear is static, separate from the dust clock');
 assert.equal(setAtlasRoadSurface(mat,'canyon','low'),true);
 assert.equal(mat.onBeforeCompile,original);
 assert.equal(mat.map,null);
 assert.equal(mat.transparent,false);
 mat.dispose();
});
