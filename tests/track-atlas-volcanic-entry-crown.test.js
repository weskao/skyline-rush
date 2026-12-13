import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { VOLCANIC_CROWN_EDGES, sampleVolcanicRoute, volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';

const vector=v=>new Vector3(...v);
const sample='ground-0';
const getBank=(model,side)=>model.group.getObjectByName(side+'-terrain').geometry;

test('the left outer basalt crest at the opening rises behind the existing lower columns without a new batch',()=>{
  const c=createVolcanicCrownChunk(sample,5,'medium'), low=createVolcanicCrownChunk(sample,5,'low');
  try {
    const up=vector(sampleVolcanicRoute(sample,1275).up);
    const top=geometry=>{
      const p=geometry.attributes.position,heights=[];
      const centre=i=>Array.from({length:6},(_,n)=>new Vector3().fromBufferAttribute(p,i+n))
        .reduce((sum,v)=>sum.add(v),new Vector3()).multiplyScalar(1/6);
      for(let i=122;i<p.count;i+=18)heights.push(centre(i+12).sub(centre(i)).dot(up));
      return Math.max(...heights);
    };
    const left=getBank(c,'left'), right=getBank(c,'right');
    assert.equal(left.attributes.position.count,716,'reuse the existing rock prisms');
    assert.equal(c.group.children.filter(n=>n.name==='left-terrain').length,1);
    assert.ok(top(left)>34&&top(left)<45,'retain a distinctly taller fractured left crest');
    assert.ok(top(right)<29,'do not place a matching cliff on the lava side');
    const corridors=VOLCANIC_CROWN_EDGES.flatMap(edge=>{
      const length=volcanicEdgeLength(edge.id);
      return Array.from({length:Math.ceil(length/8)+1},(_,i)=>({
        p:sampleVolcanicRoute(edge.id,Math.min(length,i*8)).point,
        radius:edge.width/2+3,
      }));
    });
    const p=left.attributes.position;
    for(let i=122;i<p.count;i++){
      assert.ok(corridors.every(({p:[x,,z],radius})=>Math.hypot(p.getX(i)-x,p.getZ(i)-z)>radius),
        'the rock envelopes stay outside alternate corridors as well as the main road');
    }
    assert.deepEqual(getBank(low,'left').attributes.position.array,left.attributes.position.array,
      'all quality levels keep the same static authored rock envelopes');
    const ray=new Raycaster(new Vector3(),new Vector3(),0,46);
    const mesh=c.group.getObjectByName('left-terrain');
    for(let m=1160;m<=1480;m+=5){
      const f=sampleVolcanicRoute(sample,m), up=vector(f.up), right=vector(f.right), point=vector(f.point);
      ray.ray.direction.copy(up).negate();
      for(const lane of [-16,-12,-8,0,8,12,16]){
        ray.ray.origin.copy(point).addScaledVector(right,lane).addScaledVector(up,40);
        assert.equal(ray.intersectObject(mesh).length,0,'crest stays out of the complete ground-road prism');
      }
    }
  }finally{c.dispose();low.dispose();}
});
