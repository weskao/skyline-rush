import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import * as market from '../src/taipei-market-stall.ts';
import { detailPlan } from '../src/world-tour-scene.js';
import { solidParts } from '../src/world-tour-solid-parts.js';

const material = new MeshStandardMaterial({ vertexColors: true });
const make = () => {
  const g = new Group();
  const m = market.taipeiMarketStall(material);
  g.add(m);
  return { g, m };
};
const stockAnchor = tier => {
  const anchors = detailPlan('taipei',42,tier,true,true)
    .filter(i=>i.kind==='market-stall'&&i.side===1&&i.slot===0&&Math.round(i.distance)===5053);
  assert.equal(anchors.length,1);
  assert.deepEqual(solidParts('taipei',anchors[0]),[]);
  assert.ok(anchors[0].offset>=32);
  return anchors[0];
};

test('a recessed two-storey frontage reuses the exact 5.053 km canopy material and geometry prefix',()=>{
  const target=make(), next=make();
  const base=target.m.geometry;
  const anchor=stockAnchor('high');
  const frontage=market.createTaipeiMarketRearFrontage?.();
  frontage?.apply(target.g,'taipei','high',true,anchor);
  const variant=target.m.geometry;
  assert.notEqual(variant,base,'the ordinary approach needs an upper façade behind the stock canopy');
  assert.equal(target.g.children.length,1);
  assert.equal(target.m.material,material);
  assert.equal(variant.index.count-base.index.count,288);
  for(const name of ['position','normal','color']){
    const before=base.getAttribute(name).array;
    assert.deepEqual(variant.getAttribute(name).array.slice(0,before.length),before);
  }
  assert.deepEqual(variant.index.array.slice(0,base.index.count),base.index.array);
  const positions=variant.getAttribute('position');
  for(let i=base.getAttribute('position').count;i<positions.count;i++){
    assert.ok(positions.getX(i)>=4.8&&positions.getX(i)<=10.56);
    assert.ok(positions.getY(i)>=0&&positions.getY(i)<=10.71);
    assert.ok(Math.abs(positions.getZ(i))<=6.01);
  }
  const hits = new Raycaster(new Vector3(-12,8,-2.4),new Vector3(1,0,0)).intersectObject(target.m);
  assert.ok(hits.length&&hits[0].point.x>=4.8,'the second floor must be a wall, not a shader or fence');
  frontage.apply(next.g,'taipei','medium',true,stockAnchor('medium'));
  assert.equal(next.m.geometry,variant,'quality switch and streamed re-entry reuse the same cached geometry');
  let disposals=0;
  variant.addEventListener('dispose',()=>{disposals++;});
  frontage.dispose();frontage.dispose();
  assert.equal(disposals,1);
  assert.equal(make().m.geometry,base,'other stalls keep the shared stock geometry');
});

test('Low, Endless, opposite kerb and neighbouring slots never allocate a frontage variant',()=>{
  const anchor=stockAnchor('high'), frontage=market.createTaipeiMarketRearFrontage?.();
  for(const [id,tier,finite,item] of [
    ['taipei','low',true,anchor],['taipei','high',false,anchor],
    ['taipei','high',true,{...anchor,side:-1}],['taipei','high',true,{...anchor,distance:5086}],
    ['taipei','high',true,{...anchor,slot:1}],['alpine','high',true,anchor],
  ]){
    const {g,m}=make(),base=m.geometry;
    frontage?.apply(g,id,tier,finite,item);
    assert.equal(m.geometry,base);
  }
  frontage?.dispose();
});
