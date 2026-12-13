import assert from 'node:assert/strict';
import test from 'node:test';
import {Color} from 'three';
import {createSceneryKit,terrainHeight} from '../src/world-tour-scenery.js';
import {useAuthoredStaticProp} from '../src/world-tour-detail-plan.js';
import {detailPlan} from '../src/world-tour-scene.js';
import {solidParts} from '../src/world-tour-solid-parts.js';

test('one cached ground-seated Taiwanese scooter replaces the many round props without stacking draws',()=>{
  const kit=createSceneryKit();
  let disposed=0;
  try{
    const legacy=kit.build('taipei','scooter',1);
    const [first,second]=[1,.9].map(size=>kit.build('taipei','scooter',size,true));
    assert.ok(legacy.children.length>3);
    assert.equal(first.children.length,1);
    const mesh=first.children[0],geometry=mesh.geometry;
    assert.strictEqual(second.children[0].geometry,geometry);
    assert.strictEqual(second.children[0].material,mesh.material);
    assert.equal(mesh.material.transparent,false);
    assert.ok(mesh.material.vertexColors);
    assert.equal(geometry.groups.length,0);
    const legacyTriangles=legacy.children.reduce((sum,c)=>sum+c.geometry.index.count/3,0);
    assert.ok(geometry.index.count/3<legacyTriangles*.55);
    geometry.computeBoundingBox();
    assert.ok(geometry.boundingBox.min.y>=-.03&&geometry.boundingBox.min.y<=0);
    assert.ok(geometry.boundingBox.max.y>=1.2&&geometry.boundingBox.max.y<1.8);
    const tire=new Color('#20282e'), values=geometry.attributes.color,positions=geometry.attributes.position;
    const contact=[];
    for(let i=0;i<values.count;i++)
      if(Math.abs(values.getX(i)-tire.r)<1e-6&&Math.abs(values.getY(i)-tire.g)<1e-6&&
          Math.abs(values.getZ(i)-tire.b)<1e-6&&positions.getY(i)<.005)contact.push(positions.getX(i));
    assert.ok(contact.some(x=>x<-.7)&&contact.some(x=>x>.7),'both tires meet the pavement');
    geometry.addEventListener('dispose',()=>disposed++);
  }finally{kit.dispose();}
  assert.equal(disposed,1,'one cached geometry is released once');
});

test('scooter styling keeps original anchored non-solid props and never runs in Low or Endless',()=>{
  const plan=detailPlan('taipei',79,'high',true,true);
  const item=plan.find(x=>x.kind==='scooter'&&x.side===-1);
  assert.ok(item&&item.distance>9500&&item.offset>=16);
  assert.deepEqual(solidParts('taipei',item),[]);
  assert.equal(useAuthoredStaticProp('taipei',item,'high',true,solidParts),true);
  assert.equal(useAuthoredStaticProp('taipei',item,'medium',true,solidParts),true);
  assert.equal(useAuthoredStaticProp('taipei',item,'low',true,solidParts),false);
  assert.equal(useAuthoredStaticProp('taipei',item,'high',false,solidParts),false);
  assert.equal(terrainHeight('taipei',item.distance,item.side,item.offset),0);
});
