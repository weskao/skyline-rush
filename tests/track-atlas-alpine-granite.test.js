import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { terrainHeight } from '../src/world-tour-terrain-profile.js';

test('Alpine granite is part of the existing terrain draw and stays outside the visible lane', () => {
  const kit = createSceneryKit();
  try {
    for (const [chunk, side] of [[9,-1],[16,-1],[20,1]]) for (const low of [true,false]) {
      const terrain = kit.terrain('alpine',chunk,low);
      assert.equal(terrain.children.length,2,'no extra draw for the wall');
      const mesh=terrain.children[side===-1?0:1], geometry=mesh.geometry;
      const attr=geometry.getAttribute('position'), colors=geometry.getAttribute('color');
      const stockVertices=(low?7:11)*4;
      assert.ok(attr.count>stockVertices,'selected bend has no exposed granite geometry');
      assert.equal(colors.count,attr.count);
      assert.equal(mesh.material.vertexColors,true);
      assert.ok(new Set(Array.from(colors.array.slice(stockVertices*3))).size>=8,'granite lost its tonal variation');
      assert.ok(geometry.index.count/3 <= (low?410:740),'roadsides exceeded bounded terrain triangles');
      const lateral=new THREE.Vector3(), delta=new THREE.Vector3(), p=new THREE.Vector3();
      for (let i=stockVertices;i<attr.count;i++){
        p.fromBufferAttribute(attr,i);
        let closest=null;
        for (let s=chunk*120-4;s<=(chunk+1)*120+4;s+=2){
          const frame=trackFrame('alpine',s,true);
          delta.set(p.x-frame.point.x,p.y-frame.point.y,p.z-frame.point.z);
          const along=Math.abs(delta.dot(lateral.fromArray(frame.forward)));
          if(!closest || along<closest.along)closest={along,offset:delta.dot(lateral.fromArray(frame.right))};
        }
        assert.ok(closest.offset*side>=16.2,`stone near traffic: ${closest.offset} m`);
      }
      const opposite=terrain.children[side===-1?1:0];
      assert.equal(opposite.geometry.getAttribute('position').count,stockVertices,'do not close the opposite-side view');
      for(const {geometry} of terrain.children) geometry.dispose();
    }
  } finally { kit.dispose(); }
});

test('staggered granite rows have identical seam vertices across streamed chunk boundaries',()=>{
  const kit=createSceneryKit();
  const seam=1200;
  const frame=trackFrame('alpine',seam,true);
  const origin=new THREE.Vector3(frame.point.x,frame.point.y,frame.point.z);
  const along=new THREE.Vector3(...frame.forward);
  const at=new THREE.Vector3();
  try {
    for(const low of [true,false]){
      const rows=[9,10].map(chunk=>{
        const terrain=kit.terrain('alpine',chunk,low);
        const attr=terrain.children[0].geometry.getAttribute('position');
        const seams=new Set();
        for(let i=(low?7:11)*4;i<attr.count;i++){
          at.fromBufferAttribute(attr,i).sub(origin);
          if(Math.abs(at.dot(along))<.004)seams.add(at.toArray().map(v=>v.toFixed(4)).join(','));
        }
        for(const mesh of terrain.children)mesh.geometry.dispose();
        return [...seams].sort();
      });
      assert.ok(rows[0].length>=5,'the middle stone course should continue through the chunk join');
      assert.deepEqual(rows[0],rows[1]);
    }
  } finally {kit.dispose();}
});

test('Alpine snow follows the upper slope, sharing color at chunk and quality boundaries',()=>{
  const kit=createSceneryKit();
  const colorAt=(geom,row,ring)=>{
    const color=geom.getAttribute('color'), index=row*4+ring;
    return [color.getX(index),color.getY(index),color.getZ(index)];
  };
  try{
    let snowy=0, exposed=0;
    for(const chunk of [4,5,6,29,30,31,50,51,52,70,71,72]){
      const high=kit.terrain('alpine',chunk,false),low=kit.terrain('alpine',chunk,true);
      const next=kit.terrain('alpine',chunk+1,false);
      for(let i=0;i<2;i++){
        const a=high.children[i].geometry,b=low.children[i].geometry,c=next.children[i].geometry;
        for(let ring=0;ring<4;ring++){
          assert.deepEqual(colorAt(a,10,ring),colorAt(c,0,ring));
          const station=chunk*120+60;
          const slate=i===0 && (ring===1 || ring===2) && station>8430 && station<9060;
          if(slate) assert.ok(colorAt(a,5,ring)[2]<colorAt(b,3,ring)[2],'slate exposes a darker face only in the full-quality descent');
          else assert.deepEqual(colorAt(a,5,ring),colorAt(b,3,ring));
        }
        for(let row=0;row<=10;row++){
          assert.ok(Math.max(...colorAt(a,row,0))<1.8,'keep the first ring quiet next to the road');
          const upper=colorAt(a,row,3),middle=colorAt(a,row,2);
          if(upper[2]>3.1)snowy++;
          if(middle[2]<2.0)exposed++;
          assert.ok(upper[2]>upper[0],'mountain snow must stay cool under the course lighting');
        }
        a.dispose();b.dispose();c.dispose();
      }
    }
    assert.ok(snowy>25 && exposed>30,'the upper slopes need both bright snow and exposed rock');
  } finally {kit.dispose();}
});


test('the retaining-wall drain has a recessed bed and two above-ground lips in its original terrain draw',()=>{
  const kit=createSceneryKit();
  const s=1200,side=-1,f=trackFrame('alpine',s,true),origin=new THREE.Vector3(f.point.x,f.point.y,f.point.z);
  const up=new THREE.Vector3(...f.up), right=new THREE.Vector3(...f.right), v=new THREE.Vector3();
  const channel=[[16.36,.02],[16.51,.40],[16.68,.15],[17.21,.15],[17.40,.40],[17.57,.02]];
  try{
    for(const chunk of [9,10]) for(const low of [true,false]){
      const root=kit.terrain('alpine',chunk,low), g=root.children[0].geometry,p=g.getAttribute('position');
      assert.equal(root.children.length,2);
      for(const [lane,rise] of channel){
        const expected=origin.clone().addScaledVector(right,side*lane).addScaledVector(up,terrainHeight('alpine',s,side,lane)-.06+rise);
        assert.ok(Array.from({length:p.count},(_,i)=>i).some(i=>v.fromBufferAttribute(p,i).distanceToSquared(expected)<.00001),'drain geometry continuous across stream boundaries');
      }
      assert.ok(g.index.count/3 <= (low?410:740));
      for(const m of root.children)m.geometry.dispose();
    }
  }finally{kit.dispose();}
});

test('Alpine snow settles on high chutes but not on the lowered meadow in front of the hero peak', () => {
  const kit=createSceneryKit();
  const meanSnow=(geometry,ring)=>{
    const colors=geometry.getAttribute('color');
    return Array.from({length:11},(_,i)=>colors.getZ(i*4+ring)).reduce((a,b)=>a+b,0)/11;
  };
  try{
    const upper=kit.terrain('alpine',55,false).children;
    const meadow=kit.terrain('alpine',49,false).children[0];
    assert.ok(meanSnow(upper[1].geometry,3)>5.9,'upper windward snow should read as pale ice in the daytime scene');
    assert.ok(meanSnow(meadow.geometry,3)<1.65,'the lowered vista should expose a dark meadow, not an uphill snowbank');
    assert.ok(meanSnow(upper[1].geometry,0)<1.6,'snow must not spill over to the roadside guide line');
    assert.equal(upper.length,2);
    for(const mesh of [...upper,meadow])mesh.geometry.dispose();
  } finally {kit.dispose();}
});
