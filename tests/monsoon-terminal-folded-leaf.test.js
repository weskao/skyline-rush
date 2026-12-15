import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {createMonsoonRuinsChunk} from '../src/courses/monsoon-ruins-scene.ts';
import {sampleMonsoonRoute} from '../src/courses/monsoon-ruins.ts';
const make=(from,q='medium')=>createMonsoonRuinsChunk({from,to:from+240,quality:q});
const banks=c=>c.group.children.filter(n=>n.name==='monsoon-jungle-river-valley-terrain');
test('existing folded understory adds nine grounded colonies only behind the final left wall',()=>{
 const c=make(12240),low=make(12240,'low'),before=make(12000),after=make(12480);
 try{
  const [left,right]=banks(c), g=left.geometry, ranged=g.userData.terminalFoldedLeaf??[];
  assert.equal(ranged.length,9);
  for(const old of [right,...banks(low),...banks(before),...banks(after)])assert.equal(old.geometry.userData.terminalFoldedLeaf,undefined);
  const start=ranged[0].firstFace*3;
  assert.equal(g.index.count,start+180*3);
  const vertices=g.attributes.position, p=new Vector3(), n=new Vector3(0,-1,0);
  const surface=left.clone();surface.geometry=g.clone();
  surface.geometry.setDrawRange(0,start);
  c.group.updateMatrixWorld(true);surface.updateMatrixWorld(true);
  for(const {station,lateral,firstVertex,vertices:count,faces} of ranged){
   assert(station>12320&&station<12425&&lateral<=-21);
   assert.equal(count,25);assert.equal(faces,20);
   let lo=Infinity,hi=-Infinity;
   for(let i=firstVertex;i<firstVertex+count;i++){
    const frame=sampleMonsoonRoute('ground',station), v=p.fromBufferAttribute(vertices,i);
    const across=(v.x-frame.point[0])*frame.right[0]+(v.z-frame.point[2])*frame.right[2];
    assert(across<-17.7,'protect wall lip and drive corridor');
    const ray=new Raycaster(v.clone().setY(v.y+15),n,0,30);
    // Three raycast honors the restricted index range but not any visual leaf rank.
    const hit=ray.intersectObject(surface,false)[0];
    assert(hit,'each root/leaf needs actual bank terrain beneath it');
    const dy=v.y-hit.point.y;
    if((i-firstVertex)%5===0)assert(dy<-.10&&dy>-.60,'all five leaf roots planted in rendered bank');
    lo=Math.min(lo,dy);hi=Math.max(hi,dy);
   }
   assert(hi<=1.55&&hi>=.42&&lo<-.10,'low-volumed folded leaves, not giant paddles');
  }
  surface.geometry.dispose();
  c.update(0,false,'low',false,false);
  assert(g.drawRange.count<=start);
  c.update(0,true,'medium',false,true);
  assert.equal(g.drawRange.count,Infinity);
 }
 finally{[c,low,before,after].forEach(x=>x.dispose());}
});
