import test from 'node:test';
import assert from 'node:assert/strict';
import {createVolcanicCrownChunk} from '../src/courses/volcanic-crown-scene.ts';
import {sampleVolcanicRoute,VOLCANIC_CROWN_EDGES} from '../src/courses/volcanic-crown.ts';

test('the lava channel banks are low, outside the road, and baked into the original right shoulder draw',()=>{
  const first=createVolcanicCrownChunk('ground-4',1,'medium');
  const second=createVolcanicCrownChunk('ground-4',2,'medium');
  const other=createVolcanicCrownChunk('ground-3',1,'medium');
  try{
    const got=chunk=>chunk.group.getObjectByName('right-terrain').geometry;
    const a=got(first),b=got(second),normal=got(other);
    const n=normal.attributes.position.count;
    assert.ok(a.attributes.position.count>n);
    assert.ok(a.attributes.color.count===a.attributes.position.count);
    assert.equal(first.group.children.filter(x=>x.name==='right-terrain').length,1);
    assert.equal(a.userData.lavaBankStart,n);
    assert.equal(b.userData.lavaBankStart,n);
    assert.ok(a.index.count-normal.index.count<1800);
    assert.equal(normal.attributes.color,undefined);
    const half=VOLCANIC_CROWN_EDGES.find(e=>e.id==='ground-4').width/2;
    const width=8;
    const dot=(p,q)=>p.reduce((s,v,i)=>s+v*q[i],0);
    const seam=sampleVolcanicRoute('ground-4',480);
    const coordinates=(geometry,i)=>{
      const p=geometry.attributes.position;
      return [p.getX(i),p.getY(i),p.getZ(i)];
    };
    const nRows=(a.attributes.position.count-n)/width;
    for(let i=0;i<width;i++)assert.deepEqual(coordinates(a,n+(nRows-1)*width+i),coordinates(b,n+i));
    const lanes=Array.from({length:25},(_,i)=>sampleVolcanicRoute('ground-4',i*10+240));
    let inner=0, outer=0;
    for(let i=n;i<a.attributes.position.count;i++){
      const p=coordinates(a,i);
      const f=lanes.reduce((x,y)=>Math.hypot(p[0]-x.point[0],p[2]-x.point[2])<=Math.hypot(p[0]-y.point[0],p[2]-y.point[2])?x:y,seam);
      const relative=p.map((v,k)=>v-f.point[k]);
      const x=dot(relative,f.right),up=dot(relative,f.up);
      assert.ok(x>half+22 && up<-3);
      if(x<half+39)inner++;
      if(x>half+53)outer++;
    }
    assert.ok(inner>10&&outer>10);
  }finally{[first,second,other].forEach(x=>x.dispose());}
});
