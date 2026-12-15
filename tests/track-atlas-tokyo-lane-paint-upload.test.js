import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry } from 'three';
import { WebGLAttributes } from 'three/src/renderers/webgl/WebGLAttributes.js';
import { createTokyoLanePaint } from '../src/tokyo-lane-paint.ts';

const ROWS=138, STEP=12;
function road(){
 const g=new BufferGeometry(), a=new Float32Array((ROWS+1)*6);
 for(let i=0;i<=ROWS;i++)for(let j=0;j<2;j++){
   const idx=(i*2+j)*3;
   a.set([2*Math.sin(i/20)+24*j-12,Math.cos(i/23)+j*.24,-i*STEP],idx);
 }
 g.setAttribute('position',new BufferAttribute(a,3));
 return g;
}
function recorder(){
 const log=[];let bound;
 const gl={
  FLOAT:0x1406,ARRAY_BUFFER:0x8892,createBuffer:()=>({data:null}),bindBuffer(_t,b){bound=b;},
  bufferData(_t,a){bound.data=a.slice();log.push(['data',a.byteLength]);},
  bufferSubData(_t,offset,a,start=0,count=a.length){bound.data.set(a.subarray(start,start+count),offset/a.BYTES_PER_ELEMENT);log.push(['sub',offset,start,count]);},
 };
 const gpu=WebGLAttributes(gl);
 return {log,update:a=>gpu.update(a,gl.ARRAY_BUFFER),read:a=>gpu.get(a).buffer.data};
}
test('Tokyo paint rewrites positions but does not upload identical tint after the first full buffer',()=>{
 const asphalt=road(), paint=createTokyoLanePaint(asphalt,ROWS,STEP), native=recorder();
 const g=paint.mesh.geometry, tint=g.attributes.color, points=g.attributes.position;
 try{
   paint.update(0);
   assert.equal(tint.updateRanges.length,1,'actual first upload safely consumes any pending colors');
   native.update(tint);assert.deepEqual(native.log,[['data',33120]]);
   assert.deepEqual(tint.updateRanges,[]);
   const oldVersion=tint.version,pver=points.version,before=points.array.slice();
   asphalt.attributes.position.array[0] += .375;
   paint.update(12);native.update(tint);
   assert.equal(tint.version,oldVersion,'whole all-white active set has identical colors');
   assert.equal(native.log.length,1);
   assert.ok(points.version>pver);assert.notDeepEqual(points.array,before);
 }finally{paint.dispose();asphalt.dispose();}
});

test('amber lane and packed crossing changes keep unsubmitted color intervals and parked tails intact',()=>{
 const asphalt=road(),paint=createTokyoLanePaint(asphalt,ROWS,STEP),native=recorder();
 const tint=paint.mesh.geometry.attributes.color;
 try{
   paint.update(0);native.update(tint);native.log.length=0;
   const starts=[1856,3104,1832,8036,680,1930];
   let lo=Infinity,hi=-1;
   for(const at of starts){
     const old=tint.array.slice(),v=tint.version;paint.update(at);
     let found=false;
     for(let i=0;i<old.length;i++)if(old[i]!==tint.array[i]){lo=Math.min(lo,i);hi=Math.max(hi,i);found=true;}
     assert.equal(tint.version,v+(found?1:0));
   }
   assert.ok(hi>=lo&&lo>0,'position indices stay fixed while crossing compacts the active tint slots');
   assert.equal(tint.updateRanges.length,1);
   const {start,count}=tint.updateRanges[0];
   assert.ok(start<=lo&&start+count>hi&&count<tint.array.length);
   native.update(tint);assert.deepEqual(native.log,[['sub',start*4,start,count]]);
   assert.deepEqual(native.read(tint),tint.array);
   assert.deepEqual(tint.updateRanges,[]);
   const steady=tint.version;paint.update(starts.at(-1));native.update(tint);
   assert.equal(tint.version,steady);assert.equal(native.log.length,1);
 }finally{paint.dispose();asphalt.dispose();}
});
