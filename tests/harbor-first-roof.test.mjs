import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Vector3} from 'three';
import {circuitFrame} from '../src/circuit-track.ts';
import {createHarborServiceBerths,showHarborServiceBerths} from '../src/harbor-service-berths.ts';
const digest=arrs=>{const h=createHash('sha256');for(const a of arrs)h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));return h.digest('hex');};
const m=createHarborServiceBerths(),g=m.geometry,parts=m.userData.wharfParts;
const roofNames=['standing-seam shed roof','sea-facing roof ridge'];
const [roof,cap]=parts.filter(p=>p.anchor===1083.8&&roofNames.includes(p.name));
const hashes=Object.fromEntries(['position','normal','color'].map(k=>[k,digest(parts.filter(p=>p!==roof&&p!==cap).map(p=>g.attributes[k].array.slice(p.first*3,(p.first+p.count)*3)))]));
test('only A roof and cap rise; non-owner world buffers, indices and Low unchanged',()=>{
 const pos=g.attributes.position,norm=g.attributes.normal,{point,right,forward}=circuitFrame(1083.8);
 const profile=part=>Array.from({length:part.count},(_,j)=>{
   const i=part.first+j,x=pos.getX(i)-point.x,z=pos.getZ(i)-point.z;
   return [pos.getY(i),40+x*right[0]+z*right[2],x*forward[0]+z*forward[2]];
 });
 const rows=profile(roof),c=profile(cap);
 const eaves=rows.filter(([y])=>Math.abs(y-4.905)<.0001),crest=rows.filter(([y])=>Math.abs(y-5.805)<.0001);
 assert.equal(eaves.length,12); assert.equal(crest.length,12);
 assert.ok(eaves.every(([,v,a])=>Math.abs(Math.abs(v)-3.01)<.001&&Math.abs(Math.abs(a-1.9)-5.07)<.001));
 assert.ok(crest.every(([,v])=>Math.abs(Math.abs(v)-.10)<.001));
 assert.ok(c.every(([y,v])=>Math.abs(v)<.141&&y>5.79&&y<5.91));
 for(let k=0;k<g.index.count;k+=3){
   const indices=[0,1,2].map(i=>g.index.getX(k+i));
   if(![roof,cap].some(p=>indices[0]>=p.first&&indices[0]<p.first+p.count))continue;
   const [a,b,c]=indices.map(i=>new Vector3().fromBufferAttribute(pos,i)),n=b.sub(a).cross(c.sub(a));
   assert.ok(n.lengthSq()>1e-7);
   assert.ok(n.normalize().dot(new Vector3().fromBufferAttribute(norm,indices[0]))>.9999);
 }
 assert.equal(parts.length,37);assert.deepEqual(hashes,BACKGROUND);
 assert.equal(digest([g.index.array]),'3ee4d5cb859fbab915f2b2a3142dd4b9a5b0376676d26e996389cd209192d2ba');
 assert.equal(showHarborServiceBerths(1070,'low'),false);
});
const BACKGROUND={"position":"f337726ad421cfc33377f6399514a5e87a5b3a9e3e6ac27dfef037dd75a3c826","normal":"a3bbf7fae1610ab1c560619ac7c1b6a11433a81fb87e25d121f78c939b3d89e8","color":"dc6d2ecd5a745524a15cb2f9328d0782226b53e8ec46f55f40279a473b507b0b"};
