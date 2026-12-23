import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,Group,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {trackFrame} from '../src/track-paths.ts';
import {createTaipeiRaceRoadside} from '../src/taipei-race-roadside.ts';
import {createTaipeiGatePlantingGeometry} from '../src/taipei-office-planting.ts';
import {blocksLandmark,detailPlan,roadObstacles,WORLD_THEMES} from '../src/world-tour-scene.js';
import {detailSetPlan,propParts} from '../src/world-tour-scenery.js';

test('right plaza planting hugs the sidewalk clear of existing street furniture and the road',()=>{
  const {geometry,sections}=createTaipeiGatePlantingGeometry();
  const pos=geometry.attributes.position, sample=new Vector3(), relative=new Vector3();
  const blocked=item=>WORLD_THEMES.taipei.landmarks.some(l=>blocksLandmark('taipei',l,item));
  const props=Array.from({length:4},(_,i)=>[...detailPlan('taipei',i+15,'high',true,true),
    ...detailSetPlan('taipei',i+15,'high',blocked,true,true)]).flat().filter(o=>o.side===1);
  try{
    assert.equal(sections.length,9);
    assert.equal(pos.count,geometry.attributes.color.count);
    assert.ok(geometry.index.count/3<1200);
    for(const {from,to,start,end} of sections){
      assert.ok(from>=1910&&to<=2154);
      const frames=Array.from({length:to-from+1},(_,i)=>trackFrame('taipei',from+i,true));
      for(let i=start;i<end;i++){
        sample.fromBufferAttribute(pos,i);
        const best=frames.reduce((a,b)=>sample.distanceToSquared(b.point)<sample.distanceToSquared(a.point)?b:a);
        relative.copy(sample).sub(best.point);
        const x=relative.dot(new Vector3(...best.right)),y=relative.dot(new Vector3(...best.up));
        assert.ok(x>16.16&&x<18.59,'planted box stays on the outer edge of the right walk');
        assert.ok(y>-.13&&y<1.74);
      }
      for(const item of props)for(const b of propParts(item.kind)){
        const x0=item.offset+b.min.x*item.size,x1=item.offset+b.max.x*item.size;
        const f=item.distance-b.max.z*item.size,t=item.distance-b.min.z*item.size;
        assert.ok(x1<16.2 || x0>18.6 || t<from-.3 || f>to+.3,`keeps the ${item.kind} clear`);
      }
    }
  }finally{geometry.dispose();}
});

test('plaza planting is one opaque synchronized batch only in finite Medium/High rides',()=>{
  const attached=new Group(), world=new Group();
  world.add(attached);attached.position.set(-4,5,12);
  const original=roadObstacles('taipei');
  const visual=createTaipeiRaceRoadside(attached,world);
  const get=()=>world.getObjectByName('Taipei gate east plaza planting');
  try{
    visual.update('taipei',2000,'low',0,false,false);
    assert.equal(get(),undefined);
    visual.update('taipei',2000,'medium',0,false,false);
    const mesh=get();
    assert.ok(mesh.visible&&mesh.material.depthWrite&&!mesh.material.transparent);
    assert.deepEqual(mesh.position.toArray(),attached.position.toArray());
    visual.update('taipei',2000,'high',0,false,false);
    assert.equal(get(),mesh);
    visual.update('taipei',2000,'medium',0,false,true);
    assert.equal(get(),undefined);
    assert.equal(roadObstacles('taipei'),original);
  }finally{visual.dispose();}
});

test('the bend at the gate has the black-and-yellow guard of the art, then a plain concrete one',()=>{
  const {geometry,sections}=createTaipeiGatePlantingGeometry();
  const wall=new Mesh(geometry,new MeshBasicMaterial()),ray=new Raycaster(),tint=new Color();
  const seen=(s,y)=>{
    const f=trackFrame('taipei',s,true),right=new Vector3(...f.right);
    const from=new Vector3().copy(f.point).addScaledVector(right,14).addScaledVector(new Vector3(...f.up),y);
    ray.set(from,right);
    const hit=ray.intersectObject(wall)[0];
    assert.ok(hit&&hit.distance<2.7,`${s} m has a guard ${y} m above the walk`);
    tint.fromBufferAttribute(geometry.attributes.color,hit.face.a);
    return tint.r>.4&&tint.g>.2&&tint.b<.12?'yellow':tint.r<.06?'black':'stone';
  };
  try{
    for(const {from,to} of sections){
      const row=[];
      for(let s=from+.25;s<to;s+=.25){seen(s,.1);row.push(seen(s,.8));}
      const count=paint=>row.filter(v=>v===paint).length/row.length;
      if(from<2000){
        assert.ok(count('yellow')>.35&&count('black')>.35,`${from} m is striped`);
        assert.ok(row.filter((v,i)=>i&&v!==row[i-1]).length>=8,`${from} m has narrow stripes`);
      }else assert.equal(count('stone'),1,`${from} m stays plain concrete`);
    }
  }finally{geometry.dispose();wall.material.dispose();}
});
