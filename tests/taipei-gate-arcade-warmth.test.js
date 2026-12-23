import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,MeshStandardMaterial} from 'three';
import {taipeiHeritageArcade,applyTaipeiGateArcadeWarmth} from '../src/taipei-heritage-arcade.ts';
import {detailPlan} from '../src/world-tour-scene.js';
test('only the established west Cheng-en Gate arcade borrows a cached back-panel color palette',()=>{
 const material=new MeshStandardMaterial({vertexColors:true}), target=detailPlan('taipei',16,'high',true,true).find(p=>p.kind==='heritage-arcade');
 const normal=taipeiHeritageArcade(material);
 const wrap=()=>{const g=new Group();g.add(taipeiHeritageArcade(material));return g;};
 assert.equal(target.side,-1);assert.equal(Math.round(target.distance),1997);
 assert.ok(!detailPlan('taipei',16,'low',true,true).some(p=>p.kind==='heritage-arcade'));
 const match=wrap(), repeat=wrap(),office=wrap(),neighbor=wrap(),opposite=wrap(),solid=wrap();
 applyTaipeiGateArcadeWarmth(match,target);applyTaipeiGateArcadeWarmth(repeat,target);
 applyTaipeiGateArcadeWarmth(office,{...target,distance:1350});
 applyTaipeiGateArcadeWarmth(neighbor,{...target,distance:2082});
 applyTaipeiGateArcadeWarmth(opposite,{...target,side:1});
 applyTaipeiGateArcadeWarmth(solid,{...target,kind:'shop'});
 const warm=match.children[0];
 assert.equal(warm.geometry,repeat.children[0].geometry);
 assert.notEqual(warm.geometry,normal.geometry);
 for(const o of [office,neighbor,opposite,solid])assert.equal(o.children[0].geometry,normal.geometry);
 assert.equal(warm.material,material);
 assert.equal(warm.geometry.getAttribute('position'),normal.geometry.getAttribute('position'));
 assert.equal(warm.geometry.getAttribute('normal'),normal.geometry.getAttribute('normal'));
 assert.equal(warm.geometry.index,normal.geometry.index);
 const a=normal.geometry.getAttribute('color'),b=warm.geometry.getAttribute('color'),y=warm.geometry.getAttribute('position');
 const changed=[];
 for(let i=0;i<a.count;i++)if(a.getX(i)!==b.getX(i)){
  assert.ok(b.getX(i)>a.getX(i));
  assert.ok(y.getX(i)>3.354&&y.getX(i)<3.606&&y.getY(i)>.54&&y.getY(i)<5.87);
  changed.push([y.getY(i),b.getX(i)-a.getX(i)]);
 }
 assert.equal(changed.length,108);
 assert.ok(Math.max(...changed.filter(([y])=>y>5).map(([,r])=>r))>Math.max(...changed.filter(([y])=>y<1).map(([,r])=>r))*2);
 assert.equal(b.array.byteLength,37152); // 1,080 vertices more since the arcade has dressed side walls
 material.dispose();
});
