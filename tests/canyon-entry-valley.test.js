import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Raycaster, Scene, Vector3 } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { putInstance } from '../src/geometry.ts';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
const route=classicRoadRoute('canyon');
const anchorY=route.elevation(675);
const show=(b,{id='canyon',quality='high',endless=false,preset='track',distance=675,y=anchorY}={})=>{
 const [x,z]=route.point(distance);
 b.updateSky(id,preset,endless,quality,72,distance,{x,y,z});
 b.sea.updateMatrixWorld(true);return{x,z};
};
const cast=(sea,s,lane,origin)=>{
 const [x,z]=route.point(s,lane);
 const ray=new Raycaster(new Vector3(x-origin.x,100,z-origin.z),new Vector3(0,-1,0),0,300);
 const [hit]=ray.intersectObject(sea,false);assert.ok(hit,`${s}/${lane} no continuous floor`); return hit.point.y;
};

test('the pilot reuses one existing floor draw, provides a real connected right drop and never mounts on Low',()=>{
 const scene=new Scene(), b=createClassicBackdrop(scene,new BoxGeometry(),putInstance), original=b.sea.geometry;
 show(b,{quality:'low'});assert.strictEqual(b.sea.geometry,original);
 const start=show(b);assert.notStrictEqual(b.sea.geometry,original,'no actual right-side floor relief geometry');
 const geometry=b.sea.geometry;assert.ok(geometry.index.count/3<=900);
 assert.equal(b.sea.material.map,undefined);
 assert.equal(scene.children.filter(n=>n===b.sea).length,1);
 const yPilot=cast(b.sea,675,36,start), yLeft=cast(b.sea,675,-20,start);
 assert.ok(yPilot<-24&&yPilot>-28);assert.ok(Math.abs(yLeft+6)<1e-5);
 for(let s=490;s<=900;s+=10)for(let lane=12;lane<=74;lane+=2)assert.ok(Number.isFinite(cast(b.sea,s,lane,start)));
 assert.ok(Math.abs(cast(b.sea,675,13.2,start)+6)<1e-4);
 // The analytic 675 m offset is ~5 mm inside the 10 m sampled chord.
 assert.ok(Math.abs(cast(b.sea,675,65,start)+6)<.01);
 assert.ok(Math.abs(cast(b.sea,670,65,start)+6)<1e-4);
 assert.ok(Math.abs(cast(b.sea,675,65.5,start)+6)<1e-4);
 show(b,{quality:'low'});assert.strictEqual(b.sea.geometry,original);assert.equal(b.sea.position.x,0);assert.equal(b.sea.position.z,0);
 show(b,{distance:2750});assert.strictEqual(b.sea.geometry,original);
 show(b,{endless:true});assert.strictEqual(b.sea.geometry,original);
 show(b,{id:'alpine'});assert.strictEqual(b.sea.geometry,original);
 show(b,{distance:620,quality:'medium'});assert.strictEqual(b.sea.geometry,geometry);
 const u=b.sea.material.uniforms.canyonEntryValley.value;
 assert.equal(u.y,1);
 show(b,{distance:762,y:14});assert.equal(u.x,anchorY-14);
 assert.match(b.sea.material.vertexShader,/clamp\(abs\(position.z\) \/ 6\./);
 assert.equal(b.sea.geometry,geometry);
});


test('the far bank supplies a visible elevated crest while preserving the outside level and original later windows',()=>{
 const b=createClassicBackdrop(new Scene(),new BoxGeometry(),putInstance), original=b.sea.geometry;
 const start=show(b);
 assert.ok(cast(b.sea,960,170,start)>11,'ordinary chase needs actual raised far-bank geometry, not just a trench');
 assert.ok(Math.abs(cast(b.sea,960,124,start)+6)<.02);
 assert.ok(Math.abs(cast(b.sea,960,222,start)+6)<.04);
 for(let s=830;s<=1160;s+=15)for(let lane=120;lane<=226;lane+=4)assert.ok(Number.isFinite(cast(b.sea,s,lane,start)));
 show(b,{distance:1250,y:20});assert.notStrictEqual(b.sea.geometry,original,'bank must not pop off near the live viewport');
 for(const distance of [2750,3668,9450,10180]){show(b,{distance,y:20});assert.strictEqual(b.sea.geometry,original);}
});


test('second ledge is a small notched rock bank with stable shader ownership',()=>{
 const scene=new Scene(),b=createClassicBackdrop(scene,new BoxGeometry(),putInstance);
 const firstGeom=(show(b),b.sea.geometry);
 const mode=b.sea.material.uniforms.canyonSecondBank;
 assert.equal(mode.value,0);
 const origin=show(b,{distance:1720,y:route.elevation(1720)});
 assert.equal(mode.value,1);
 assert.ok(b.sea.geometry.index.count/3<340);
 const face=s=>{const t=(s-1810)/390;return 141+8*Math.cos(5*t)+29*t;};
 const first=cast(b.sea,1910,face(1910)+18,origin), notch=cast(b.sea,2020,face(2020)+18,origin), last=cast(b.sea,2110,face(2110)+18,origin);
 assert.ok(first>14&&last>12&&Math.max(first,last)-notch>4);
 assert.ok(Math.abs(cast(b.sea,1910,face(1910)-2,origin)+6)<1e-5);
 assert.ok(Math.abs(cast(b.sea,1910,face(1910)+58,origin)+6)<1e-5);
 assert.match(b.sea.material.fragmentShader,/weatheredBedding/);
 show(b,{distance:1720,quality:'low'});assert.equal(mode.value,0);assert.equal(b.sea.geometry.index.count,6);
 show(b,{distance:9450});assert.equal(mode.value,0);assert.equal(b.sea.geometry.index.count,6);
 show(b);assert.equal(mode.value,0);assert.equal(b.sea.geometry,firstGeom);
});
