import assert from 'node:assert/strict';
import test from 'node:test';
import * as backdrop from '../src/classic-backdrop.ts';

test('Alpine uses two distant ridgelines without touching low quality, other skies or the road',()=>{
 const {useAlpineDistantValley,alpineDistantPeaks}=backdrop;
 assert.equal(typeof useAlpineDistantValley,'function');
 assert.equal(useAlpineDistantValley('alpine','track',false,'medium'),true);
 assert.equal(useAlpineDistantValley('alpine','track',false,'high'),true);
 assert.equal(useAlpineDistantValley('alpine','track',false,'low'),false);
 assert.equal(useAlpineDistantValley('alpine','track',true,'high'),false);
 assert.equal(useAlpineDistantValley('alpine','snow',false,'high'),false);
 assert.equal(useAlpineDistantValley('aurora','track',false,'high'),false);
 const peaks=alpineDistantPeaks();
 assert.equal(peaks.length,30);
 for(const [i,peak] of peaks.entries()){
   const radius=Math.hypot(peak.x,peak.z);
   assert.ok(i<15?(radius>=1100&&radius<1500):radius>1640);
   assert.ok(Number.isFinite(peak.y+peak.yaw+peak.sx+peak.sy+peak.sz));
   assert.ok(peak.sy*.5+peak.y>=165);
 }
 const near=peaks.slice(0,15);
 assert.ok(near.some(p=>p.x<0)&&near.some(p=>p.x>0)&&near.some(p=>p.z<0)&&near.some(p=>p.z>0));
});

test('Alpine peak snow receives crest height from the mountain vertex', async()=>{
 const {Scene,BoxGeometry,ShaderLib}=await import('three');
 const {mountains,updateSky}=backdrop.createClassicBackdrop(new Scene(),new BoxGeometry(),()=>{});
 const shader={...ShaderLib.standard,uniforms:{}};
 mountains.material.onBeforeCompile(shader);
 updateSky('alpine','track',false,'high',0);
 assert.equal(shader.uniforms.alpinePeakTone.value,1);
 assert.match(shader.vertexShader,/vMountainCrest\s*=\s*position\.y\s*;/);
 updateSky('coastal','track',false,'high',0);
 assert.equal(shader.uniforms.alpinePeakTone.value,0);
});

test('switching from Alpine back to Coastal restores the original mountain instances', async()=>{
 const {Scene,BoxGeometry,Object3D}=await import('three');
 const dummy=new Object3D();
 const {mountains,updateSky,disposeInactiveMountainGeometry}=backdrop.createClassicBackdrop(
  new Scene(),new BoxGeometry(),(mesh,index,x,y,z,sx,sy,sz,yaw=0)=>{
   dummy.position.set(x,y,z);
   dummy.scale.set(sx,sy,sz);
   dummy.rotation.y=yaw;
   dummy.updateMatrix();
   mesh.setMatrixAt(index,dummy.matrix);
  });
 const original=mountains.instanceMatrix.array.slice();
 const originalGeometry=mountains.geometry;
 updateSky('alpine','track',false,'high',0);
 assert.notDeepEqual(mountains.instanceMatrix.array,original);
 assert.notEqual(mountains.geometry,originalGeometry);
 updateSky('coastal','track',false,'high',0);
 assert.deepEqual(mountains.instanceMatrix.array,original);
 assert.equal(mountains.geometry,originalGeometry);
 disposeInactiveMountainGeometry();
});

test('Alpine ridge keeps subdued rock and snow contrast after the distance fog',async()=>{
 const {Scene,BoxGeometry,ShaderLib}=await import('three');
 const scene=new Scene(),box=new BoxGeometry();
 const {mountains,updateSky,disposeInactiveMountainGeometry}=backdrop.createClassicBackdrop(scene,box,()=>{});
 const shader={...ShaderLib.standard,uniforms:{}};
 try{
   mountains.material.onBeforeCompile(shader);
   assert.match(shader.fragmentShader,/#include <fog_fragment>\s*#ifdef USE_FOG\s*if\(alpinePeakTone>\.5\)/);
   assert.match(shader.fragmentShader,/vMountainCrest[^;]+vAuroraLakeFace\.y/);
   assert.match(shader.fragmentShader,/mix\(gl_FragColor\.rgb,alpineDistanceStone,[^;]+alpineAerial/);
   updateSky('alpine','track',false,'high',8670);
   assert.equal(shader.uniforms.alpinePeakTone.value,1);
   assert.equal(mountains.count,30);
   updateSky('alpine','track',false,'low',8670);
   assert.equal(shader.uniforms.alpinePeakTone.value,0);
 }finally{
   disposeInactiveMountainGeometry();
   scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});
   box.dispose();
 }
});
