import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { circuitFrame } from '../src/circuit-track.ts';
import { createHarborServiceBerths, showHarborServiceBerths } from '../src/harbor-service-berths.ts';

test('only the outer working berth roof is gabled, with the original eave, batch and valid normals', () => {
  const m=createHarborServiceBerths(),g=m.geometry,parts=m.userData.wharfParts;
  const [body,crest]=parts.slice(32,34);
  assert.equal(body.anchor,1516.7);assert.equal(body.name,'standing-seam shed roof');
  assert.equal(crest.anchor,1516.7);assert.equal(crest.name,'sea-facing roof ridge');
  assert.equal(parts.length,37);assert.equal(g.index.count,1332);
  assert.equal(showHarborServiceBerths(1478,'low'),false);
  const digest=(xs)=>{const h=createHash('sha256');for(const a of xs)h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));return h.digest('hex');};
  const untouched=parts.filter(p=>p!==body&&p!==crest);
  const {point,right}=circuitFrame(body.anchor),pos=g.attributes.position,normal=g.attributes.normal;
  const offshore=(i)=>(pos.getX(i)-point.x)*right[0]+(pos.getZ(i)-point.z)*right[2];
  const liftedPiles=new Set(untouched.filter(p=>p.anchor===body.anchor
    && p.name==='concrete support pile' && offshore(p.first)<-45));
  assert.equal(liftedPiles.size,2);
  for(const [key,expected] of Object.entries({
    position:'ec23c46c6040797c38a56aba7c63d707e8b3e117bad34e6d5678046dd50d56b2',
    normal:'b8de8e92326d41b78ebbd778c509541181553a434f72dcd50691d942e29fe092',
    color:'6b71464c1e3e52fd75405ae4eed41723c218e4a1085705d0109263ec59a36fbf',
  })) {
    const a=g.getAttribute(key).array;
    const baseline=untouched.map(p=>{
      const values=a.slice(p.first*3,(p.first+p.count)*3);
      if(key!=='position'||!liftedPiles.has(p))return values;
      // A later detail raised just these two caps. Independently check their
      // tops and feet, then normalize only the intended Y changes for the roof baseline.
      let tops=0;
      for(let i=1;i<values.length;i+=3){
        if(values[i]===Math.fround(1.99)){values[i]=Math.fround(.39);tops++;}
        else assert.equal(values[i],Math.fround(-1.73),'offshore pile foot');
      }
      assert.equal(tops,12,'all and only upper pile vertices are raised');
      return values;
    });
    assert.equal(digest(baseline),expected);
  }
  assert.equal(digest([g.index.array]),'3ee4d5cb859fbab915f2b2a3142dd4b9a5b0376676d26e996389cd209192d2ba');
  const profile=(part)=>Array.from({length:part.count},(_,k)=>{
    const i=part.first+k;
    const cross=(pos.getX(i)-point.x)*right[0]+(pos.getZ(i)-point.z)*right[2]+40;
    return [pos.getY(i),cross];
  });
  const y0=5.355,y1=6.855;
  const b=profile(body),cap=profile(crest);
  assert.ok(b.every(([y])=>Math.abs(y-y0)<.0001||Math.abs(y-y1)<.0001),'eave and ridge elevations');
  assert.ok(b.filter(([y])=>y<6).every(([,z])=>Math.abs(Math.abs(z)-3.56)<.001),'original eave preserved');
  assert.ok(b.filter(([y])=>y>6).every(([,z])=>Math.abs(Math.abs(z)-.12)<.001),'narrow nondegenerate roof crest');
  assert.ok(cap.every(([,z])=>Math.abs(z)<.151)&&cap.some(([y])=>y>6.94&&y<6.97));
  const a=new Vector3(),x=new Vector3(),z=new Vector3(),n=new Vector3(),expected=new Vector3();
  for(let k=0;k<g.index.count;k+=3){
    const i=g.index.getX(k);if(i<body.first||i>=crest.first+crest.count)continue;
    a.fromBufferAttribute(pos,i);
    x.fromBufferAttribute(pos,g.index.getX(k+1)).sub(a);
    z.fromBufferAttribute(pos,g.index.getX(k+2)).sub(a);
    n.crossVectors(x,z);
    assert.ok(n.lengthSq()>1e-7);
    assert.ok(n.normalize().dot(expected.fromBufferAttribute(normal,i))>.9999);
  }
});
