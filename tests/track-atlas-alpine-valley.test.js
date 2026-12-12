import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';
import {appendAlpineDescentValley} from '../src/alpine-descent-valley.ts';

test('Alpine valley has a continuous descending floor and distant ridge beyond the original bank',()=>{
 const kit=createSceneryKit(),gathered=[];
 try{
  const seam=9000,h=trackFrame('alpine',seam,true),axis=new Vector3(...h.right),up=new Vector3(...h.up),a=new Vector3();
  const ahead=new Vector3(...h.forward), expected=[];
  for(const q of [false,true])for(const [chunk,last] of [[74,true],[75,false]]){
    const root=kit.terrain('alpine',chunk,q,true,null,false,true);gathered.push(root);
    assert.equal(root.children.length,2,'the right bank still shares its original draw');
    const p=root.children[1].geometry.attributes.position,verts=[];
    for(let i=0;i<p.count;i++){
      a.fromBufferAttribute(p,i).sub(h.point);
      if(Math.abs(a.dot(ahead))>.01||a.dot(axis)<71.9)continue;
      verts.push([a.dot(axis),a.dot(up)].map(n=>+n.toFixed(2)));
    }
    expected.push([...new Set(verts.map(v=>v.join(',')))].sort());
    assert.ok(verts.some(v=>v[0]>110&&v[1]<-32),'valley floor drops below the old bank');
    assert.ok(verts.some(v=>v[0]>195&&v[1]>-22),'far ridge surfaces rise in the distance');
    const g=root.children[1].geometry;
    assert.equal(g.attributes.color.count,p.count);
    const stock=kit.terrain('alpine',chunk,q,true,null,false,false);gathered.push(stock);
    const base=stock.children[1].geometry, extra=g.index.count-base.index.count;
    assert.ok(extra>0&&extra/3<=(q?48:80),'the far bank has at most four strips per row');
    const left=root.children[0].geometry.attributes.position;
    assert.equal(left.count,(q?7:11)*4,'opposing cliff is untouched');
  }
  for(const seam of expected)assert.deepEqual(seam,expected[0]);
  const old=kit.terrain('alpine',74,false,true,null,false,false);gathered.push(old);
  const pos=old.children[1].geometry.attributes.position;
  assert.ok(pos.count<gathered[0].children[1].geometry.attributes.position.count,'Endless is not changed');
 }finally{gathered.forEach(g=>g.children.forEach(m=>m.geometry.dispose()));kit.dispose();}
});

test('The valley surface does not project beneath an earlier hairpin or the finish',()=>{
 const kit=createSceneryKit(),material=new MeshBasicMaterial({side:DoubleSide}),pieces=[];
 try{
   for(let chunk=70;chunk<85;chunk++){
     const g=kit.terrain('alpine',chunk,false,true,null,false,false);
     const right=g.children[1].geometry,stock=right.userData.baseTerrainVertices;
     const positions=Array.from(right.attributes.position.array.slice(0,stock*3)),faces=[];
     const colors=Array.from(right.attributes.color.array.slice(0,stock*3));
     appendAlpineDescentValley(positions,faces,colors,chunk*120,(chunk+1)*120,1);
     const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3));
     geometry.setIndex(faces);pieces.push(new Mesh(geometry,material));
     g.children.forEach(m=>m.geometry.dispose());
   }
   assert.ok(pieces.some(p=>p.geometry.index.count>0));
   const down=new Vector3(0,-1,0);
   for(let station=0;station<=10200;station+=15){
     const {point,right}=trackFrame('alpine',station,true);
     for(const side of [-12,0,12]){
       const p=new Vector3(point.x+right[0]*side,point.y+120,point.z+right[2]*side);
       assert.equal(new Raycaster(p,down,0,250).intersectObjects(pieces).length,0,`valley crossed the road at ${station}m`);
     }
   }
 }finally{pieces.forEach(p=>p.geometry.dispose());material.dispose();kit.dispose();}
});
