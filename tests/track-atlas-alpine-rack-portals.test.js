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
