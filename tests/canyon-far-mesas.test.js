import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, BoxGeometry, Object3D } from 'three';
import * as backdrop from '../src/classic-backdrop.ts';

test('distant sandstone mesas replace pointed cones only on finite detailed Canyon',async()=>{
 const {createCanyonFarMesa,useCanyonDistantMesa,canyonDistantMesas}=await import('../src/canyon-far-mesas.ts');
 const geometry=createCanyonFarMesa(), vertices=geometry.getAttribute('position');
 let crest=0;for(let i=0;i<vertices.count;i++)if(vertices.getY(i)>.30)crest++;
 assert.ok(crest>=4,'more than one vertex makes a flat ridge rather than a point');
 assert.ok(geometry.index.count/3<=36);
 assert.equal(useCanyonDistantMesa('canyon','track',false,'high'),true);
 assert.equal(useCanyonDistantMesa('canyon','track',false,'medium'),true);
 for(const args of [['canyon','track',false,'low'],['canyon','sunset',false,'high'],['canyon','track',true,'high'],['alpine','track',false,'high']]){
  assert.equal(useCanyonDistantMesa(...args),false);
 }
 const mesas=canyonDistantMesas();
 assert.equal(mesas.length,30);
 assert.ok(mesas.slice(0,15).every(v=>Math.hypot(v.x,v.z)>=980&&Math.hypot(v.x,v.z)<1400));
 assert.ok(mesas.slice(15).every(v=>Math.hypot(v.x,v.z)>=1730));
 assert.ok(mesas.slice(0,15).every(v=>v.sx<300),'near mesas leave breaks instead of a solid ring');
 assert.ok(mesas.slice(15).every(v=>v.sx<420),'far shelves leave visible gaps');
 assert.ok(mesas.slice(0,15).filter(v=>v.sy<103).length>=2,'some near bays leave the horizon open');
 assert.ok(mesas.slice(15).filter(v=>v.sy<192).length>=2,'far shelves have a different notch rhythm');
 assert.ok(Math.max(...mesas.slice(0,15).map(v=>v.sy))-Math.min(...mesas.slice(0,15).map(v=>v.sy))>95);
 geometry.dispose();
});

test('leaving Canyon restores the original 30-instance batch without changing the active Low sky',()=>{
 const dummy=new Object3D();
 const {mountains,updateSky,disposeInactiveMountainGeometry}=backdrop.createClassicBackdrop(
  new Scene(),new BoxGeometry(),(mesh,index,x,y,z,sx,sy,sz,yaw=0)=>{
   dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.y=yaw;
   dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
  });
 const oldGeometry=mountains.geometry,oldMatrix=mountains.instanceMatrix.array.slice();
 updateSky('canyon','track',false,'low',0);
 assert.equal(mountains.geometry,oldGeometry);
 updateSky('canyon','track',false,'high',0);
 assert.notEqual(mountains.geometry,oldGeometry);
 assert.notDeepEqual(mountains.instanceMatrix.array,oldMatrix);
 assert.equal(mountains.count,30);
 updateSky('coastal','track',false,'high',0);
 assert.equal(mountains.geometry,oldGeometry);
 assert.deepEqual(mountains.instanceMatrix.array,oldMatrix);
 disposeInactiveMountainGeometry();
});

test('switching back leaves Canyon on the same cached shape and only disposes inactive geometry',()=>{
 const {mountains,updateSky,disposeInactiveMountainGeometry}=backdrop.createClassicBackdrop(new Scene(),new BoxGeometry(),()=>{});
 const legacy=mountains.geometry;
 updateSky('alpine','track',false,'high',0);
 const alpine=mountains.geometry;
 updateSky('canyon','track',false,'high',0);
 const canyon=mountains.geometry;
 updateSky('alpine','track',false,'high',0);
 assert.equal(mountains.geometry,alpine);
 updateSky('canyon','track',false,'high',0);
 assert.equal(mountains.geometry,canyon);
 const disposals=[];
 for(const [label,g] of [['legacy',legacy],['alpine',alpine],['canyon',canyon]])g.addEventListener('dispose',()=>disposals.push(label));
 disposeInactiveMountainGeometry();
 assert.deepEqual(disposals,['legacy','alpine']);
});

test('only the Canyon mountain shading cools the distant silhouette through scene fog',()=>{
 const {mountains,updateSky}=backdrop.createClassicBackdrop(new Scene(),new BoxGeometry(),()=>{});
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',
  fragmentShader:'#include <color_fragment>\n#include <fog_fragment>'};
 mountains.material.onBeforeCompile(shader);
 updateSky('canyon','track',false,'high',0);
 assert.equal(shader.uniforms.canyonPeakTone.value,1);
 assert.match(shader.fragmentShader,/#ifdef USE_FOG[\s\S]*float canyonMesaHaze = smoothstep\([^;]*vFogDepth/);
 assert.match(shader.fragmentShader,/if\(canyonPeakTone>\.5\)[\s\S]*float canyonMesaHaze[\s\S]*canyonMesaBedding/,'existing distant mesalands need visible sediment bands');
 assert.match(shader.fragmentShader,/canyonMesaFootprint\s*=\s*fwidth/);
 assert.match(shader.fragmentShader,/canyonMesaBedding[^;]*canyonMesaHaze/);
 updateSky('aurora','track',false,'high',0);
 assert.equal(shader.uniforms.canyonPeakTone.value,0);
});
