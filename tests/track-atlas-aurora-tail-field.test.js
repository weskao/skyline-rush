import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene,Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createAuroraEscarpment} from '../src/aurora-escarpment.ts';
import {AURORA_FIR_COMPANIONS} from '../src/aurora-forest-bands.ts';
import {AURORA_ICE_COLOR,AURORA_TAIL_LAKE,makeAuroraIce,updateAuroraIce} from '../src/aurora-lakeshore-ice.ts';
import {AURORA_FENCE_RUNS,AURORA_SNOW_FENCE_NAME,SNOWFIELD_Y,createAuroraSnowFenceGeometry} from '../src/aurora-snow-fence.ts';

const route=classicRoadRoute('aurora');
const state=(distance,quality='high',endless=false,id='aurora')=>{
  const u=makeAuroraIce(), [x,z]=route.point(distance);
  updateAuroraIce(u,id,{x,z},distance,endless,quality);
  return u;
};

test('drifts and the lower lake shape the late snowfield in finite Medium and High only',()=>{
  for(const quality of ['medium','high']){
    for(const at of [4800,5300,5900,7760,9241,9976])assert.equal(state(at,quality).auroraApronSnow.value,1,`drifts at ${at} m`);
    const u=state(7760,quality);
    assert.equal(u.auroraTailLake.value,1);
    assert.deepEqual(u.auroraIceOrigin.value.toArray(),route.point(7760),'the pattern stays fixed to the ground');
  }
  assert.equal(state(4300).auroraApronSnow.value,0,'the gallery keeps its own snow');
  assert.equal(state(6600).auroraTailLake.value,0);
  assert.equal(state(9800).auroraTailLake.value,0,'the finish does not look back at a cut-off lake');
  for(const u of [state(7760,'low'),state(7760,'high',true),state(7760,'high',false,'canyon')])
    assert.deepEqual([u.auroraApronSnow.value,u.auroraTailLake.value],[0,0]);
});

test('the lower lake keeps the road, its rock shelves and its firs on snow',()=>{
  const {x,z,axisX,axisZ,along,across}=AURORA_TAIL_LAKE;
  assert.ok(Math.abs(Math.hypot(axisX,axisZ)-1)<.001);
  // 14 m is the most the bays push the shore outwards.
  const inside=(px,pz)=>{
    const dx=px-x,dz=pz-z;
    return (1-Math.hypot((dx*axisX+dz*axisZ)/along,(-dx*axisZ+dz*axisX)/across))*across+14;
  };
  for(let s=5000;s<=10400;s+=10)for(const lateral of [-116,0,116]){
    assert.ok(inside(...route.point(s,lateral))<0,`dry ground at ${s} m, ${lateral} m from the road`);
  }
  assert.match(AURORA_ICE_COLOR,/snowOutsideLake \*= 1\. - frozen;/);
});

test('timber fences stand on the snowfield in the gaps between shelves, firs and road',()=>{
  const {geometry,segments}=createAuroraSnowFenceGeometry(route), scene=new Scene(), cliffs=createAuroraEscarpment(scene);
  const point=new Vector3(), local=new Vector3(), matrix=new Matrix4(), position=geometry.attributes.position;
  const road=Array.from({length:641},(_,i)=>route.point(4000+i*10));
  const firs=AURORA_FIR_COMPANIONS.map(fir=>route.point(fir.station,fir.lane));
  try{
    assert.ok(segments.length>=120&&segments.every((bay,i)=>!i||bay.from>=segments[i-1].to));
    for(const {from,to,start,end} of segments){
      cliffs.update(route,Math.max(0,from-60),'high');
      const shelves=scene.getObjectByName('Aurora snow-layered escarpment');
      for(let i=start;i<end;i+=3){
        point.fromBufferAttribute(position,i);
        assert.ok(point.y>=-.31&&point.y<=2.41,'posts are driven into the snow and end at eye height');
        const near=Math.min(...road.map(([x,z])=>Math.hypot(point.x-x,point.z-z)));
        assert.ok(near>38,`${from}-${to} m stays ${near} m off the road`);
        for(const [x,z] of firs)assert.ok(Math.hypot(point.x-x,point.z-z)>4);
        for(let j=0;j<shelves.count;j++){
          shelves.getMatrixAt(j,matrix);
          local.set(point.x,matrix.elements[13],point.z).applyMatrix4(matrix.invert());
          assert.ok(Math.abs(local.x)>1.04||Math.abs(local.z)>1.04,`${from}-${to} m is outside shelf ${j}`);
        }
      }
    }
  }finally{geometry.dispose();cliffs.dispose();}
});

test('fences are one opaque draw that submits only the nearby bays and never exists on Low',()=>{
  const scene=new Scene(), cliffs=createAuroraEscarpment(scene);
  const get=()=>scene.getObjectByName(AURORA_SNOW_FENCE_NAME);
  try{
    cliffs.update(route,7760,'low');
    assert.equal(get(),undefined);
    cliffs.update(route,1120,'high');
    assert.equal(get().visible,false,'nothing is drawn beside the lake');
    let most=0;
    for(let s=3900;s<=9900;s+=20){
      cliffs.update(route,s,'high');
      const {visible,position,geometry,material}=get(), {start,count}=geometry.drawRange, [x,z]=route.point(s);
      assert.ok(visible&&!material.transparent&&start%36===0&&count%36===0&&start+count<=geometry.index.count);
      assert.deepEqual(position.toArray(),[-x,SNOWFIELD_Y,-z]);
      most=Math.max(most,count/3);
    }
    assert.ok(most<=3400,`${most} triangles`);
    assert.ok(AURORA_FENCE_RUNS.some(([a,b,side])=>side<0&&a<4300&&b>4240),'the open side faces the avalanche gallery');
    cliffs.update(route,7760,'low');
    assert.equal(get(),undefined);
  }finally{cliffs.dispose();}
});
