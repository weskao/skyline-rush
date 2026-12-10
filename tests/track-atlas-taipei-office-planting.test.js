import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { createTaipeiRaceRoadside } from '../src/taipei-race-roadside.ts';
import { createTaipeiOfficePlantingGeometry } from '../src/taipei-office-planting.ts';
import { createSceneryKit, sceneryPlan, terrainHeight } from '../src/world-tour-scenery.js';
import { detailPlan } from '../src/world-tour-scene.js';

test('Taipei office entrance keeps a planted sidewalk edge, leaving the walkway and car corridor open', () => {
  const parent=new Group(), offsetLayer=new Group();
  parent.add(offsetLayer);offsetLayer.position.set(49,3,65);
  const roadside=createTaipeiRaceRoadside(offsetLayer,parent);
  try {
    roadside.update('taipei',1380,'low',0,false,false);
    assert.equal(parent.getObjectByName('Taipei office sidewalk planting'),undefined,'Low does not allocate the optional geometry');
    roadside.update('taipei',1380,'high',0,false,false);
    const planter=parent.getObjectByName('Taipei office sidewalk planting');
    assert.ok(planter?.visible,'the left office approach has a real planter and hedge mesh');
    assert.ok(planter.material.depthWrite&&!planter.material.transparent);
    assert.equal(planter.parent,parent,'native planting is a sibling of streamed chunks, not a leaked chunk');
    assert.deepEqual(planter.position.toArray(),offsetLayer.position.toArray());
    const g=planter.geometry, pos=g.attributes.position;
    assert.equal(pos.count,g.attributes.color.count);
    assert.ok(g.index.count/3<1800,'one bounded opaque planting batch');
    const frames=Array.from({length:533},(_,i)=>trackFrame('taipei',1150+i,true));
    const n=new Vector3(), world=new Vector3(), relative=new Vector3();
    let minHeight=Infinity,maxHeight=-Infinity;
    for(let i=0;i<pos.count;i++){
      world.fromBufferAttribute(pos,i);
      let distance=Infinity, frame;
      for(const sample of frames){
        relative.copy(world).sub(sample.point);
        const along=Math.abs(relative.dot(n.fromArray(sample.forward)));
        if(along<distance){distance=along;frame=sample;}
      }
      assert.ok(frame);
      relative.copy(world).sub(frame.point);
      const left=-relative.dot(n.fromArray(frame.right));
      assert.ok(left>15.8&&left<18.7,'walkway stays open and planters sit on the outer sidewalk');
      const h=relative.dot(n.fromArray(frame.up));
      minHeight=Math.min(minHeight,h);maxHeight=Math.max(maxHeight,h);
    }
    assert.ok(minHeight<.06&&maxHeight>1&&maxHeight<2.4,'rooted planters, believable low shade, clear sightline');
    offsetLayer.position.add(new Vector3(-18,0,3));
    roadside.update('taipei',1540,'medium',1,true,false);
    assert.deepEqual(planter.position.toArray(),offsetLayer.position.toArray());
    assert.equal(parent.getObjectByName(planter.name),planter,'medium/reduced keep the same static opaque asset');
    roadside.update('taipei',2500,'high',2,false,false);
    assert.equal(planter.visible,false);
    roadside.update('taipei',1380,'high',2,false,true);
    assert.equal(parent.getObjectByName(planter.name),undefined,'Endless does not get the finite approach layer');
  }finally{roadside.dispose();}
});

test('office planting does not intersect existing shopfronts, bus stops or street furniture', () => {
  const {geometry,sections}=createTaipeiOfficePlantingGeometry(), kit=createSceneryKit();
  try {
    const p=new Vector3(), itemBox=new Box3(), overlap=new Vector3();
    const plots=sections.map(s=>{
      const box=new Box3();
      for(let i=s.start;i<s.end;i++)box.expandByPoint(p.fromBufferAttribute(geometry.attributes.position,i));
      return [s.from,box];
    });
    for(let chunk=9;chunk<=13;chunk++) for(const item of [...sceneryPlan('taipei',chunk),...detailPlan('taipei',chunk,'high')]){
      if(item.side!==-1)continue;
      const prop=kit.build('taipei',item.kind,item.size);
      kit.place(prop,'taipei',item.distance,-item.offset,terrainHeight('taipei',item.distance,item.side,item.offset));
      prop.updateMatrixWorld(true);
      for(const element of prop.children) {
        itemBox.setFromObject(element);
        for(const [metres,plot] of plots) {
          if(!plot.intersectsBox(itemBox))continue;
          itemBox.clone().intersect(plot).getSize(overlap);
          assert.ok(Math.min(overlap.x,overlap.y,overlap.z)<.06,`${item.kind} crosses the planter at ${metres}m`);
        }
      }
    }
  } finally {geometry.dispose();kit.dispose();}
});
