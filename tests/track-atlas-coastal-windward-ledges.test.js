import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {trackFrame} from '../src/track-paths.ts';
import {createSceneryKit} from '../src/world-tour-scenery.js';

test('the finite inshore headland has grounded, faceted accents without another terrain draw or road intrusion',()=>{
  const kit=createSceneryKit(), groups=[];
  const get=(chunk,low=false,finite=true)=>{
    const root=kit.terrain('coastal',chunk,low,true,null,true,finite);
    groups.push(root);
    assert.equal(root.children.length,1);
    return root.children[0];
  };
  try {
    const main=get(27),again=get(27),low=get(27,true),legacy=get(27,false,false),
      net=get(29),outside=get(41);
    const a=main.geometry, b=again.geometry, meta=a.userData.coastalWindwardLedges;
    assert.ok(meta,'the authored rock accents have inspectable station and mesh ranges');
    assert.deepEqual(meta,b.userData.coastalWindwardLedges);
    assert.deepEqual(meta.stations,[3310]);
    assert.equal(low.geometry.userData.coastalWindwardLedges,undefined);
    assert.equal(legacy.geometry.userData.coastalWindwardLedges,undefined);
    assert.equal(outside.geometry.userData.coastalWindwardLedges,undefined);
    assert.equal(net.geometry.userData.coastalWindwardLedges,undefined,'existing anchor-net bays stay separate');
    assert.ok(net.geometry.userData.coastalNetStations.length);
    assert.equal(main.material,net.material);
    const p=a.getAttribute('position'), color=a.getAttribute('color'), rail=a.userData.coastalWindwardParapet;
    const end=rail?.first??p.count, indexEnd=rail?.firstIndex??a.index.count;
    const positions=p.array.subarray(meta.first*3,end*3);
    assert.equal(color.count,p.count);
    assert.ok(positions.every(Number.isFinite));
    const distinct=new Set();
    for(let i=0;i<positions.length;i+=3)distinct.add(positions.slice(i,i+3).join(','));
    assert.equal(meta.feet.length,18,'three rock shelves each have three ground cross-sections');
    assert.equal(distinct.size,36,'two stepped crest edges, not one apex per rocky shelf');
    assert.equal(indexEnd-meta.firstIndex,180,'closed shelves with a bounded triangle budget');
    assert.deepEqual(positions,b.getAttribute('position').array.subarray(meta.first*3,end*3));
    assert.ok(a.index.array.subarray(meta.firstIndex,indexEnd).every(i=>i>=meta.first&&i<end));
    const relief=a.getAttribute('coastalRelief');
    assert.equal(relief.count,p.count);
    const shelfRelief=relief.array.subarray(meta.first,end);
    assert.ok(shelfRelief.every(v=>v<-.12&&v>=-1),'shelves share inshore cliff mineral- and joint-shading');
    assert.ok(Math.max(...shelfRelief)-Math.min(...shelfRelief)>.14,'softer rock toes grade into the host face');
    // The stock paired bank vertices and the inner shoulder are untouched.
    assert.deepEqual(p.array.subarray(0,88*3),legacy.geometry.getAttribute('position').array);
    const f=trackFrame('coastal',3310,true),o=new Vector3(f.point.x,f.point.y,f.point.z),r=new Vector3(...f.right);
    for(let i=meta.first;i<end;i++){
      const v=new Vector3().fromBufferAttribute(p,i).sub(o);
      assert.ok(v.dot(r)<-16.5,'rock feet, sides and peaks clear the 12 m playing half-width by more than 4.5 m');
    }
    assert.ok(meta.feet.length>=3&&meta.feet.every(v=>v.embed<-.1&&v.embed>-.65),'rocks continue into the actual underlying triangles');
    assert.equal(main.material.transparent,false);
    assert.equal(main.material.map,null);
  }finally{groups.forEach(g=>g.children.forEach(m=>m.geometry.dispose()));kit.dispose();}
});

test('the 3.410 km chase view has a grounded rock face ahead of the next wire-net bay',()=>{
  const kit=createSceneryKit();
  const get=(chunk,low=false,finite=true)=>kit.terrain('coastal',chunk,low,true,null,true,finite).children[0];
  const face=get(28),next=get(29),simple=get(28,true),endless=get(28,false,false);
  try{
    const g=face.geometry,p=g.attributes.position,f=trackFrame('coastal',3446,true);
    const addition=g.userData.coastalWindwardLedges;
    assert.deepEqual(addition?.stations,[3446],'add three folded ledges ahead of the measured empty rock face');
    const rail=g.userData.coastalWindwardParapet;
    assert.equal((rail?.firstIndex??g.index.count)-addition.firstIndex,180);
    assert.equal(face.parent.children.length,1,'share the existing packed terrain draw');
    assert.equal(face.material,next.material);
    assert.deepEqual(next.geometry.userData.coastalNetStations,[3524]);
    assert.equal(g.userData.coastalNetStations,undefined);
    assert.equal(simple.geometry.userData.coastalWindwardLedges,undefined);
    assert.equal(endless.geometry.userData.coastalWindwardLedges,undefined);
    assert.ok(addition.feet.length===18&&addition.feet.every(x=>x.embed<-.25));
    const origin=new Vector3(f.point.x,f.point.y,f.point.z),right=new Vector3(...f.right);
    for(let n=addition.first;n<(rail?.first??p.count);n++){
      assert.ok(new Vector3().fromBufferAttribute(p,n).sub(origin).dot(right)<-16.5,'all faces remain outside the driving shoulder');
    }
  }finally{for(const p of [face,next,simple,endless])p.geometry.dispose();kit.dispose();}
});
