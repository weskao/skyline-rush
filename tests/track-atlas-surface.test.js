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

test('Aurora black ice follows both actual ice sectors across UV rebases in the opaque road pass',()=>{
 const mat=new MeshStandardMaterial();
 setAtlasRoadSurface(mat,'aurora','high',-1,1524);
 const s=shader();mat.onBeforeCompile(s,undefined);
 const base=s.uniforms.atlasRoadIceOrigin.value;
 assert.deepEqual(base.toArray(),[0,1]);
 const ranges=s.uniforms.atlasRoadIceRanges.value.toArray();
 assert.deepEqual(ranges,[900,1680,7760,8550]);
 const version=mat.version;
 assert.equal(setAtlasRoadSurface(mat,'aurora','high',-1,1548),false);
 assert.deepEqual(base.toArray(),[1536,1]);
 assert.equal(mat.version,version);
 assert.match(s.fragmentShader,/vAtlasRoadUV.y\s*\*\s*24\.0*\s*\+\s*atlasRoadIceOrigin.x/);
 assert.match(s.fragmentShader,/roughnessFactor\s*=\s*mix\([^;]*atlasBlackIce/);
 assert.match(s.fragmentShader,/diffuseColor.rgb[^;]*atlasBlackIce/);
 setAtlasRoadSurface(mat,'aurora','high');
 assert.equal(base.y,0);
 setAtlasRoadSurface(mat,'canyon','high',2,1548);
 assert.equal(base.y,0);
 assert.equal(mat.transparent,false);
 assert.equal(mat.map,null);
 mat.dispose();
});

test('orbital pavement borrows a violet edge sheen without a second pass or texture',()=>{
 const mat=new MeshStandardMaterial(), original=mat.onBeforeCompile;
 setAtlasRoadSurface(mat,'cosmic','high');
 const s=shader();mat.onBeforeCompile(s,undefined);
 const sheen=s.uniforms.atlasOrbitalSheen, version=mat.version;
 assert.ok(sheen?.value>0.1);
 assert.match(s.fragmentShader,/fract\(vAtlasRoadUV.y\s*\*\s*2\.\)/);
 assert.match(s.fragmentShader,/diffuseColor.rgb[^;]*atlasOrbitalSheen/);
 assert.equal(setAtlasRoadSurface(mat,'taipei','medium'),false);
 assert.equal(sheen.value,0);
 assert.equal(setAtlasRoadSurface(mat,'cosmic','medium'),false);
 assert.ok(sheen.value>0.1);
 assert.equal(mat.version,version);
 assert.equal(setAtlasRoadSurface(mat,'cosmic','low'),true);
 assert.equal(mat.onBeforeCompile,original);
 assert.equal(mat.transparent,false);
 assert.equal(mat.map,null);
 mat.dispose();
});

test('Aurora ice has static, distance-filtered longitudinal scratches inside its glazed sectors only',()=>{
 const mat=new MeshStandardMaterial();
 assert.equal(setAtlasRoadSurface(mat,'aurora','medium',-1,1120),true);
 const s=shader();mat.onBeforeCompile(s,undefined);
 const fragment=s.fragmentShader;
 assert.match(fragment,/atlasIceScratch\s*=\s*atlasBlackIce\s*\*/);
 assert.match(fragment,/fwidth\(iceScratchCell\)/);
 assert.match(fragment,/iceScratchCell\s*=.*atlasUV\.x/);
 assert.match(fragment,/iceScratchLength\s*=.*station/);
 assert.match(fragment,/roughnessFactor[^;]*atlasIceScratch/);
 assert.doesNotMatch(fragment.match(/if \(atlasRoadIceOrigin[\s\S]+?(?=if \(atlasOrbitalSheen)/)?.[0]??'',/atlasRoadDustClock/);
 assert.equal(setAtlasRoadSurface(mat,'aurora','low',-1,1120),true);
 assert.equal(mat.map,null);
 assert.equal(mat.transparent,false);
 mat.dispose();
});

test('Aurora asphalt shows short alternating amber glints aligned with world-space roadside reflectors',()=>{
 const mat=new MeshStandardMaterial();
 try{
  const s=shader();
  s.fragmentShader+='\n#include <emissivemap_fragment>';
  setAtlasRoadSurface(mat,'aurora','high',-1,1499);
  mat.onBeforeCompile(s,undefined);
  const origin=s.uniforms.atlasRoadIceOrigin.value,key=mat.customProgramCacheKey();
  assert.match(s.fragmentShader,/atlasReflectorBay\s*=\s*floor\(station\s*\/\s*60\.0{1,2}\s*\+\s*\.5\)/);
  assert.match(s.fragmentShader,/mod\(atlasReflectorBay,\s*2\.\)/);
  assert.match(s.fragmentShader,/totalEmissiveRadiance[^;]*atlasRoadAmber/);
  assert.match(s.fragmentShader,/atlasRoadAmber\s*=[^;]*atlasBlackIce/);
  assert.equal(setAtlasRoadSurface(mat,'aurora','high',-1,1550),false);
  assert.equal(mat.customProgramCacheKey(),key);
  assert.deepEqual(origin.toArray(),[1536,1],'absolute placement survives the 1536 m rebase');
  setAtlasRoadSurface(mat,'aurora','high',-1,NaN);
  assert.equal(origin.y,0,'manually selected weather keeps the original surface');
  setAtlasRoadSurface(mat,'aurora','low',-1,1550);
  assert.equal(mat.map,null);
  assert.equal(mat.transparent,false);
 }finally{mat.dispose();}
});


test('lakeshore ice only compresses the strongest direct sheen in the first Aurora glaze sector',()=>{
 const mat=new MeshStandardMaterial();try{
  setAtlasRoadSurface(mat,'aurora','high',-1,1120);
  const f=shader();f.fragmentShader+='\n#include <lights_fragment_end>';
  mat.onBeforeCompile(f,undefined);
  assert.match(f.fragmentShader,/atlasLakeIceGlare\s*=\s*glazeSpan\.x/,
    'only the lakeshore glaze may enter the direct glint limit');
  assert.match(f.fragmentShader,/float\s+lakeIceExcess\s*=\s*max\(0\.0,\s*lakeIcePeak\s*-\s*lakeIceKnee\)/,
    'leave weak specular highlights unchanged');
  assert.match(f.fragmentShader,/reflectedLight\.directSpecular\s*\*=\s*mix/);
  assert.doesNotMatch(f.fragmentShader,/reflectedLight\.indirectSpecular\s*\*=|reflectedLight\.directDiffuse\s*\*=/);
  const low=shader();low.fragmentShader+='\n#include <lights_fragment_end>';
  setAtlasRoadSurface(mat,'aurora','low',-1,1120);
  mat.onBeforeCompile(low,undefined);
  assert.doesNotMatch(low.fragmentShader,/atlasLakeIceGlare/);
 }finally{mat.dispose();}
});


test('Aurora gallery spill follows the existing amber bay windows and does not add or reflect a physical light',()=>{
 const mat=new MeshStandardMaterial();
 try{
  const f=shader();f.fragmentShader+='\n#include <emissivemap_fragment>';
  setAtlasRoadSurface(mat,'aurora','high',-1,4224);mat.onBeforeCompile(f,undefined);
  assert.match(f.fragmentShader,/float\s+auroraGalleryFrom\s*=\s*4060\.0/);
  assert.match(f.fragmentShader,/float\s+auroraGalleryTo\s*=\s*4440\.0/);
  assert.match(f.fragmentShader,/min\(auroraBayStart\s*\+\s*auroraGallerySpacing,\s*auroraGalleryTo\)/,
   'the last partial bay uses its real center');
  assert.match(f.fragmentShader,/fwidth\(station\)/);
  assert.match(f.fragmentShader,/auroraGallerySpill\s*=.*atlasUV\.x/s);
  assert.match(f.fragmentShader,/totalEmissiveRadiance\s*\+=.*auroraGallerySpill/);
  assert.equal(mat.map,null);assert.equal(mat.transparent,false);
  setAtlasRoadSurface(mat,'aurora','low',-1,4224);
  const low=shader();mat.onBeforeCompile(low,undefined);
  assert.doesNotMatch(low.fragmentShader,/auroraGallerySpill/);
 }finally{mat.dispose();}
});

test('Cosmic tunnel floors carry long paired violet reflections only under the existing roof bays',()=>{
 const mat=new MeshStandardMaterial();
 try{
  const s=shader();s.fragmentShader+='\n#include <emissivemap_fragment>';
  setAtlasRoadSurface(mat,'cosmic','high',0,NaN,5160);
  mat.onBeforeCompile(s,undefined);
  assert.match(s.fragmentShader,/orbitalReflection\s*=\s*hyperdriveInside\s*\*/);
  assert.match(s.fragmentShader,/reflectionFlank\s*=\s*abs\(vAtlasRoadUV\.x-\.5\)/);
  assert.match(s.fragmentShader,/reflectionRibbon[^;]*reflectionFlank/);
  assert.match(s.fragmentShader,/totalEmissiveRadiance[^;]*orbitalReflection/);
  assert.match(s.fragmentShader,/reflectionLength[^;]*hyperdriveBay/);
  const materialVersion=mat.version;
  assert.equal(setAtlasRoadSurface(mat,'taipei','medium',0,NaN,5160),false);
  assert.equal(s.uniforms.atlasOrbitalDockOrigin.value.y,0);
  assert.equal(mat.version,materialVersion);
  assert.equal(setAtlasRoadSurface(mat,'cosmic','low'),true);
  assert.equal(mat.map,null);
  assert.equal(mat.transparent,false);
 }finally{mat.dispose();}
});
