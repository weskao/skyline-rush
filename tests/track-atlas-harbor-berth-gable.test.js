import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { circuitFrame } from '../src/circuit-track.ts';
import { createHarborServiceBerths, showHarborServiceBerths } from '../src/harbor-service-berths.ts';

test('the outer working berth retains its roof profile, while only the two approved roof pairs may vary', () => {
  const m=createHarborServiceBerths(),g=m.geometry,parts=m.userData.wharfParts;
  const [body,crest]=parts.slice(32,34);
  assert.equal(body.anchor,1516.7);assert.equal(body.name,'standing-seam shed roof');
  assert.equal(crest.anchor,1516.7);assert.equal(crest.name,'sea-facing roof ridge');
  assert.equal(parts.length,37);assert.equal(g.index.count,1332);
  assert.equal(showHarborServiceBerths(1478,'low'),false);
  const digest=(xs)=>{const h=createHash('sha256');for(const a of xs)h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));return h.digest('hex');};
  // Berth A gained its own roof profile without changing the surrounding parts.
  // Assert exact native owner ranges before excluding the two intentional roof changes.
  assert.deepEqual(parts.slice(12,14),[
    {name:'standing-seam shed roof',anchor:1083.8,first:288,count:24},
    {name:'sea-facing roof ridge',anchor:1083.8,first:312,count:24},
  ]);
  const outerRoof=new Set([body,crest]), innerRoof=new Set(parts.slice(12,14));
  const untouched=parts.filter(p=>!outerRoof.has(p)&&!innerRoof.has(p));
  assert.equal(untouched.length,33);
  const {point,right}=circuitFrame(body.anchor),pos=g.attributes.position,normal=g.attributes.normal;
  const offshore=(i)=>(pos.getX(i)-point.x)*right[0]+(pos.getZ(i)-point.z)*right[2];
  const liftedPiles=new Set(untouched.filter(p=>p.anchor===body.anchor
    && p.name==='concrete support pile' && offshore(p.first)<-45));
  assert.equal(liftedPiles.size,2);
  for(const [key,expected] of Object.entries({
    position:'05e18a40db07e011eef858dfab86ed58fa0c3d49aba2dd1ad0dc07cdf9350354',
    normal:'4cb996419ceb13a84e5332b7a3410701773040076bfa57b8a5097af4a53c81e6',
    color:'2cf06949a0bc041724c598d1ad8ea949db2f69b92c66c4312d4503681f7f5428',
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
