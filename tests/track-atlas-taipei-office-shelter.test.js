import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3, Vector3} from 'three';
import {useAuthoredStaticProp} from '../src/world-tour-detail-plan.js';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {detailPlan, roadObstacles} from '../src/world-tour-scene.js';

test('Office shelter look is selected for real finite civic streets but never for Low, Endless or other districts',()=>{
  const officeShelters=Array.from({length:7},(_,i)=>detailPlan('taipei',i+8,'high',true,true))
    .flat().filter(item=>item.kind==='bus-stop'&&item.distance>=1000&&item.distance<1700);
  assert.ok(officeShelters.some(item=>Math.round(item.distance)===1065),'roadside shelter visible from 1.05 km');
  const use=(id,item,tier,finite)=>useAuthoredStaticProp(id,item,tier,finite,()=>[]);
  for(const item of officeShelters){
    assert.equal(use('taipei',item,'high',true),true);
    assert.equal(use('taipei',item,'medium',true),true);
    assert.equal(use('taipei',item,'low',true),false);
    assert.equal(use('taipei',item,'high',false),false);
  }
  for(const distance of [999.8,1700,6000])assert.equal(use('taipei',{kind:'bus-stop',distance},'high',true),false);
  assert.equal(use('tokyo',officeShelters[0],'high',true),false);
});

test('Civic shelters reuse a single warm opaque mesh with the exact legacy bounds and triangles',()=>{
  const kit=createSceneryKit();
  try {
    const stock=kit.build('taipei','bus-stop',1,false), civic=kit.build('taipei','bus-stop',1,true);
    const tint=kit.build('taipei','bus-stop',1.21,true);
    assert.equal(stock.children.length,6);
    assert.equal(civic.children.length,1,'all six opaque pieces share one draw');
    const made=civic.children[0], g=made.geometry, rgb=g.attributes.color;
    assert.equal(made.geometry,tint.children[0].geometry);
    assert.ok(made.material.vertexColors&&made.material.depthWrite&&!made.material.transparent);
    assert.equal(g.index.count,stock.children.reduce((n,m)=>n+m.geometry.index.count,0));
    const oldBox=new Box3().setFromObject(stock,true), newBox=new Box3().setFromObject(civic,true);
    assert.ok(oldBox.min.distanceTo(newBox.min)<1e-5&&oldBox.max.distanceTo(newBox.max)<1e-5);
    const coord=new Vector3(), packed=new Vector3();
    for(let ix=0,face=0;face<stock.children.length;face++){
      const piece=stock.children[face]; piece.updateMatrix();
      const {position}=piece.geometry.attributes;
      for(let v=0;v<position.count;v++,ix++){
        coord.fromBufferAttribute(position,v).applyMatrix4(piece.matrix);
        packed.fromBufferAttribute(g.attributes.position,ix);
        assert.ok(coord.distanceTo(packed)<1e-5);
        assert.ok(rgb.getX(ix)>rgb.getZ(ix),'stone, dark metal and display avoid the bright cyan stock palette');
      }
    }
    assert.equal(roadObstacles('taipei').length,41);
    let freed=0;g.addEventListener('dispose',()=>freed++);
    kit.dispose(); assert.equal(freed,1);
  }finally{kit.dispose();}
});
