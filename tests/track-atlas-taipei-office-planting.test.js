import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { createTaipeiRaceRoadside } from '../src/taipei-race-roadside.ts';
import { createTaipeiOfficePlantingGeometry, TAIPEI_OFFICE_PLANTERS } from '../src/taipei-office-planting.ts';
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
    const authored=createTaipeiOfficePlantingGeometry();
    const plants=authored.sections.find(part=>part.from===TAIPEI_OFFICE_PLANTERS.at(-1)[0]).end;
    authored.geometry.dispose();
    for(let i=0;i<plants;i++){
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
    const plots=sections.filter(s=>TAIPEI_OFFICE_PLANTERS.some(([from])=>s.from===from)).map(s=>{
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

test('the office approach ties outer sidewalk planting to a solid low park parcel in the same batch',()=>{
 const {geometry,sections}=createTaipeiOfficePlantingGeometry();
 try{
  assert.equal(sections.length,TAIPEI_OFFICE_PLANTERS.length+1);
  const parcel=sections.at(-1), hedge=sections.at(-2);
  assert.equal(parcel.from,970);assert.equal(parcel.to,1695);
  assert.equal(parcel.start,hedge.end);
  const pos=geometry.attributes.position;
  assert.equal(parcel.end,pos.count);
  assert.ok(geometry.index.count/3<1800);
  const cols=6,step=20,forward=new Vector3(),right=new Vector3(),up=new Vector3(),point=new Vector3();
  const interesting=[];
  for(let i=parcel.start;i<parcel.start+cols*38;i++){
   const col=(i-parcel.start)%cols,row=Math.floor((i-parcel.start)/cols);
   const metres=Math.min(parcel.to,parcel.from+step*row),f=trackFrame('taipei',metres,true);
   point.fromBufferAttribute(pos,i).sub(f.point);
   assert.ok(Math.abs(point.dot(forward.fromArray(f.forward)))<.002);
   const lateral=-point.dot(right.fromArray(f.right)), y=point.dot(up.fromArray(f.up));
   assert.ok(lateral>=18.65&&lateral<=124.01,'land remains outside the sidewalk and retains the building setback');
   assert.ok(y<-.025&&y>-.8,'parcel meets foundations from below');
   if(col===cols-1&&metres>1110&&metres<1580)interesting.push(lateral);
  }
  assert.ok(interesting.length>12&&interesting.every(v=>v>120),'the visible approach is no longer an empty blue plane');
 }finally{geometry.dispose();}
});

test('the right civic shopfronts meet a paved land toe under the same opaque parcel',()=>{
 const {geometry,sections}=createTaipeiOfficePlantingGeometry();
 try{
  const parcel=sections.at(-1),p=geometry.attributes.position;
  const cols=4,step=20,rows=38,leftParcelVertices=rows*6;
  const start=parcel.start+leftParcelVertices;
  assert.equal(parcel.end-start,rows*cols);
  const right=new Vector3(),up=new Vector3(),forward=new Vector3(),point=new Vector3();
  for(let i=start;i<parcel.end;i++){
   const row=Math.floor((i-start)/cols),metres=Math.min(parcel.to,parcel.from+step*row);
   const f=trackFrame('taipei',metres,true);
   point.fromBufferAttribute(p,i).sub(f.point);
   const lateral=point.dot(right.fromArray(f.right));
   assert.ok(Math.abs(point.dot(forward.fromArray(f.forward)))<.002);
   assert.ok(lateral>=18.65&&lateral<=78.01);
   assert.ok(point.dot(up.fromArray(f.up))<-.07,'pavement sits below the shopfootings');
  }
  assert.ok(geometry.index.count/3<1750,'no extra object, material or draw range');
 }finally{geometry.dispose();}
});
