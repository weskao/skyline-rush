import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {ALPINE_GALLERY,appendAlpineRackGallery} from '../src/alpine-rack-gallery.ts';
import {alpineRackHeight,alpineRackPoint} from '../src/alpine-rack-bed.ts';
import {trackFrame} from '../src/track-paths.ts';

const make=(start,end,side=-1,low=false)=>{
  const p=[],i=[],c=[];appendAlpineRackGallery(p,i,c,start,end,side,low);
  return {p,i,c};
};
const triples=xs=>Array.from({length:xs.length/3},(_,i)=>xs.slice(i*3,i*3+3).join(','));

test('the Alpine snow canopy is a grounded open-sided structure over the left rack, with a common streamed seam',()=>{
  const [from,to]=ALPINE_GALLERY;
  const high=make(from,to), low=make(from,to,-1,true);
  assert.equal(make(from,to,1).i.length,0);
  assert.equal(make(from-120,from).i.length,0);
  assert.equal(make(to,to+120).i.length,0);
  assert.ok(high.i.length>low.i.length&&low.i.length>0);
  assert.equal(high.p.length,high.c.length);
  const next=new Set(triples(make(3600,3720).p));
  assert.ok(triples(make(3480,3600).p).filter(x=>next.has(x)).length>=12,'roof and parapets link through a streamed cut');
  const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(high.p,3));
  g.setIndex(high.i);
  const material=new MeshBasicMaterial({side:DoubleSide}), mesh=new Mesh(g,material);
  const hit=(s,x,above,up)=>{
    const f=trackFrame('alpine',s,true);
    const origin=new Vector3(...alpineRackPoint(s,x,alpineRackHeight(s)+above,f));
    const dir=new Vector3(...f.up).multiplyScalar(up);
    return new Raycaster(origin,dir,0,10).intersectObject(mesh).map(h=>h.distance);
  };
  try{
    for(const x of [-12,0,12])assert.equal(hit(3537,x,0,1).length,0,'road and shoulder do not enter the canopy');
    assert.ok(hit(3537,24,0,1)[0]>5,'leave a clear rail corridor beneath the roof');
    assert.ok(hit(3537,24,7,-1)[0]<1.6,'snow slab above the rails');
    const f=trackFrame('alpine',3550,true);
    const between=new Raycaster(new Vector3(...alpineRackPoint(3550,18,alpineRackHeight(3550)+2,f)),
      new Vector3(...f.right).negate(),0,8);
    assert.equal(between.intersectObject(mesh).length,0,'the road-facing side is open between columns');
  }finally{g.dispose();material.dispose();}
});

test('the Alpine canopy is appended to the existing left terrain stream, not a separate draw',()=>{
  const kit=createSceneryKit();
  try{
    const chunk=30, from=chunk*120;
    for(const low of [true,false]){
      const root=kit.terrain('alpine',chunk,low);
      assert.equal(root.children.length,2);
      const current=make(from,from+120,-1,low);
      const attr=root.children[0].geometry.attributes.position;
      const first=attr.count-current.p.length/3;
      for(let x=0;x<current.p.length;x++)assert.equal(attr.array[first*3+x],Math.fround(current.p[x]));
      for(const {geometry} of root.children)geometry.dispose();
    }
  }finally{kit.dispose();}
});
