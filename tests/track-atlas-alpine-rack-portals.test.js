import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';
import {ALPINE_RACK_FROM,ALPINE_RACK_TO,alpineRackHeight,alpineRackPoint} from '../src/alpine-rack-bed.ts';
import {ALPINE_RACK_PORTALS,appendAlpineRackPortals} from '../src/alpine-rack-portals.ts';

function compiled(from,to,side=-1,low=false){
  const p=[],i=[],c=[];
  appendAlpineRackPortals(p,i,c,from,to,side,low);
  return {p,i,c};
}

test('both Alpine rail ends recede into dark open bores while the road remains outside',()=>{
  const [entry,exit]=ALPINE_RACK_PORTALS;
  assert.ok(entry.front>ALPINE_RACK_FROM&&entry.back<ALPINE_RACK_FROM);
  assert.ok(exit.front<ALPINE_RACK_TO&&exit.back>ALPINE_RACK_TO);
  assert.equal(compiled(3000,5000,1).i.length,0);
  assert.equal(compiled(4000,4300).i.length,0);
  const material=new MeshBasicMaterial({side:DoubleSide});
  try{
    for(const {front,back} of [entry,exit]){
      const min=Math.min(front,back)-4,max=Math.max(front,back)+4;
      const high=compiled(min,max),low=compiled(min,max,-1,true);
      assert.equal(high.p.length,high.c.length);
      assert.ok(high.i.length>low.i.length&&low.i.length>120);
      const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(high.p,3));
      g.setIndex(high.i);
      const mesh=new Mesh(g,material);
      const sign=Math.sign(back-front);
      const cast=(x,y)=>{
        const s=front-sign*2,f=trackFrame('alpine',s,true);
        const from=new Vector3(...alpineRackPoint(s,x,alpineRackHeight(s)+y,f));
        // Follow the opening from just outside its face.
        const to=new Vector3(...alpineRackPoint(back,x,alpineRackHeight(back)+y));
        return new Raycaster(from,to.sub(from).normalize(),0,50).intersectObject(mesh)[0]?.distance;
      };
      assert.equal(cast(8,1.7),undefined,'do not obstruct a racing or airborne vehicle');
      assert.ok(cast(19.5,1.7)<4,'the flanking rock masonry is present at the mouth');
      const tunnelDepth=cast(24.1,1.7);
      assert.ok(tunnelDepth>12,'the central aperture goes into rock before a recessed dark wall');
      g.dispose();
    }
  }finally{material.dispose();}
});

test('the portal uses the left bank stream without a new draw and keeps indices in its own vertex range',()=>{
  const chunk=Math.floor(ALPINE_RACK_PORTALS[0].front/120);
  const kit=createSceneryKit();
  try{
    for(const low of [true,false]){
      const {p,i}=compiled(chunk*120,(chunk+1)*120,-1,low);
      const roots=kit.terrain('alpine',chunk,low);
      assert.equal(roots.children.length,2);
      const g=roots.children[0].geometry;
      const positions=g.attributes.position, base=positions.count-p.length/3;
      assert.ok(g.index.array.slice(-i.length).every((idx,k)=>idx===base+i[k]));
      assert.ok(positions.array.slice(-p.length).every((n,k)=>n===Math.fround(p[k])));
      for(const {geometry} of roots.children)geometry.dispose();
    }
  }finally{kit.dispose();}
});

test('Portal crown fixtures preserve train clearance and do not introduce a lamp at the road',()=>{
  for(const {front,back} of ALPINE_RACK_PORTALS){
    const from=Math.min(front,back),to=Math.max(front,back),sign=Math.sign(back-front);
    const {p,c}=compiled(from,to+.1),low=compiled(from,to+.1,-1,true);
    const amber=i=>p.length===c.length&&c[i]>4.1&&c[i+1]>2.5&&c[i+2]<1.6;
    const lit=[];
    for(let i=0;i<p.length;i+=3)if(amber(i))lit.push(new Vector3(...p.slice(i,i+3)));
    assert.equal(lit.length,12,'three slim amber lenses, four vertices each');
    assert.ok(low.c.every((v,i)=>i%3!==0||v<=4.1));
    for(const point of lit){
      const centres=[5,14,23].map(d=>new Vector3(...alpineRackPoint(front+sign*d,24.05,alpineRackHeight(front+sign*d)+4.89)));
      assert.ok(centres.some(centre=>point.distanceTo(centre)<1),'fixtures stay near the bore crown, not over the road');
    }
    const split=front+14*sign;
    const n=g=>g.c.filter((v,i)=>i%3===0&&v>4.1&&g.c[i+1]>2.5&&g.c[i+2]<1.6).length;
    assert.equal(n(compiled(from,split))+n(compiled(split,to+.1)),12,'no gap or duplication at a streamed seam');
  }
});

test('the exposed rear portal heels meet the actual hillside below the rack without closing any road lane',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  try{
    for(const {front,back} of ALPINE_RACK_PORTALS){
      const sign=Math.sign(back-front), min=Math.min(front,back)-12,max=Math.max(front,back)+12;
      const author=compiled(min,max), geo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(author.p,3));
      geo.setIndex(author.i);
      const mesh=new Mesh(geo,material);
      const rear=(x,y)=>{
        const from=back+sign*9,to=back-sign*2;
        const a=new Vector3(...alpineRackPoint(from,x,alpineRackHeight(from)+y));
        const b=new Vector3(...alpineRackPoint(to,x,alpineRackHeight(to)+y));
        return new Raycaster(a,b.sub(a).normalize(),0,12).intersectObject(mesh)[0];
      };
      assert.ok(rear(20.0,-5),'rear granite heel reaches the hillside below the original raised floor');
      assert.equal(rear(8,-5),undefined,'the slope support never reaches a road lane');
      assert.equal(rear(24.1,7),undefined,'no cap above the authored exterior outline');
      geo.dispose();
    }
  }finally{material.dispose();}
});
