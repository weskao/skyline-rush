import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createRace} from '../src/race-factory.ts';
import {setLayoutSeed} from '../src/game.js';
import {clearRecoveryContacts,resolvePlayerContacts,trackPhaseExit} from '../src/player-contacts.js';
import {vehicleContactSize} from '../src/vehicle-contact-size.js';
import {createWorldTrackFrames} from '../src/world-track-frames.ts';

const geom=createWorldTrackFrames();
setLayoutSeed(()=>683205133);
const build=(r,c)=>{
  const f=geom.trackFrame(r.trackId,c.distance,c.span,c.tokyoShortcut);
  const [right,up,forward]=[f.right,f.up,f.forward].map(v=>new Vector3(...v));
  const b=vehicleContactSize(r,c),half=[b.halfWidth,(b.height??1.8)/2,(b.front+b.rear)/2];
  const center=new Vector3(f.point.x,f.point.y,f.point.z).addScaledVector(right,c.x).addScaledVector(up,c.altitude+half[1]).addScaledVector(forward,(b.front-b.rear)/2);
  return {center,axes:[right,up,forward],half};
};
function penetration(r,p,b){
  const a=build(r,p), q=build(r,b), d=q.center.clone().sub(a.center);
  const axes=[...a.axes,...q.axes,...a.axes.flatMap(x=>q.axes.map(y=>x.clone().cross(y)))];
  const support=(z,n)=>z.half.reduce((sum,h,i)=>sum+h*Math.abs(z.axes[i].dot(n)),0);
  return Math.min(...axes.filter(x=>x.lengthSq()>1e-14).map(x=>{const n=x.clone().normalize();return support(a,n)+support(q,n)-Math.abs(d.dot(n));}));
}
const contact=(r,prev)=>{
  const p=r.player;
  resolvePlayerContacts(r,prev,p.x,p.x,false,undefined,false);
};
function create(){
  const r=createRace('tokyo',{mode:'classic'}),p=r.player,b=r.traffic[25];
  assert.equal(b.kind,'tokyo-bus');
  Object.assign(r,{phase:'racing',elapsed:87.58,rivals:[],traffic:[b],props:[]});
  Object.assign(p,{distance:7210.159158922432,x:1.1294695430307486,altitude:0,speed:38.18,cooldown:1.4333333333333336,tokyoShortcut:'B'});
  Object.assign(b,{distance:7215.730079364441,x:-8.24441797548777,homeX:-8.24441797548777,altitude:0,speed:10.68,cooldown:1.4333333333333336});
  return {r,p,b};
}
function createHeld(state=create()){
  const {r,p,b}=state;
  const split={distance:p.distance,x:p.x,tokyoShortcut:p.tokyoShortcut,altitude:p.altitude,speed:p.speed,cooldown:p.cooldown};
  const busAtSplit={distance:b.distance,x:b.x,altitude:b.altitude,speed:b.speed,cooldown:b.cooldown};
  Object.assign(p,{distance:7207.61430168919,x:-6.968381562086647,tokyoShortcut:undefined,speed:82.63,cooldown:0,collisions:9});
  Object.assign(b,{distance:7215.026190475553,x:-7.5,altitude:0,speed:23,cooldown:0});
  r.elapsed=87.51666666666299;
  contact(r,7206.237135022523);
  assert.equal(p.collisions,10,'actual pre-split encounter installed by stock resolver, not mocked');
  assert.equal(p.impact.kind,'vehicle');
  Object.assign(p,split);
  Object.assign(b,busAtSplit);
  r.elapsed=87.58333333332965;
  return {r,p,b};
}
test('Tokyo shared fork still separates touching cars during cooldown without counting a second hit',()=>{
  const {r,p,b}=createHeld();
  assert.ok(penetration(r,p,b)>0.10,'road-frame overlap present from native replay');
  const prior=p.collisions, impact=p.impact, originalStation=p.distance, busState={x:b.x,distance:b.distance,speed:b.speed};
  contact(r,7209.498476689191);
  assert.equal(p.collisions,prior);
  assert.equal(p.tokyoShortcut,'B');
  assert.equal(p.distance,originalStation);
  assert.equal(p.impact,impact,'do not manufacture a second impact while the original cooldown is active');
  assert.deepEqual({x:b.x,distance:b.distance,speed:b.speed},busState,'do not move unrelated main-road bus for visual cleanup');
  assert.ok(penetration(r,p,b)<=0.02,'shared fork still has '+penetration(r,p,b).toFixed(3)+' m overlap after stock resolution');
});
test('same-road contact separates overlapping cars even during the cooldown',()=>{
  const {r,p,b}=create();
  Object.assign(p,{distance:7209.498476689191,tokyoShortcut:undefined,x:-5.897145169932214});
  Object.assign(b,{distance:7215.552023808886,x:-8.286690781043324});
  const prior=p.collisions;
  assert.ok(penetration(r,p,b)>0.08);
  contact(r,7208.866251689191);
  assert.equal(p.collisions,prior);
  assert.ok(penetration(r,p,b)<0.03);
});
test('separated branch and vertically clear controls retain their stock poses',()=>{
  for (const [ps,bs,alt] of [[7300,7296,0],[7210.159158922432,7215.730079364441,3.6]]){
    const {r,p,b}=createHeld();
    p.distance=ps;b.distance=bs;b.altitude=alt;
    assert.ok(penetration(r,p,b)<0);
    const old=[p.x,p.distance,b.x,b.distance,p.collisions];
    contact(r,p.distance-0.6);
    assert.deepEqual([p.x,p.distance,b.x,b.distance,p.collisions],old);
  }
});

test('a real third vehicle blocks the preferred exit rather than forcing a side change or moving traffic',()=>{
  const {r,p,b}=createHeld();
  const third={ ...b, body:{halfWidth:.55, front:1, rear:1, height:1.8}, x:-5.5,
    distance:p.distance, tokyoShortcut:undefined, speed:p.speed, cooldown:0};
  while(penetration(r,p,third)>-.025 && third.x<0) third.x+=.005;
  assert.ok(penetration(r,p,third)<0);
  const from=p.x; p.x=from+.1291;
  try{assert.ok(penetration(r,p,third)>0,'blocking vehicle occupies the corridor');}finally{p.x=from;}
  r.traffic.push(third);
  const original=[p.x,p.distance,p.collisions,b.x,third.x];
  contact(r,7209.498476689191);
  assert.deepEqual([p.x,p.distance,p.collisions,b.x,third.x],original);
});
test('ghost phase clears the old encounter and expiry does not replace it with a mixed-route correction',()=>{
  const {r,p,b}=createHeld(), initial=[p.x,p.distance,p.collisions,b.x];
  p.effects.ghost=.01;
  trackPhaseExit(r,1/60);
  contact(r,7209.498476689191);
  assert.deepEqual([p.x,p.distance,p.collisions,b.x],initial);
  p.effects.ghost=0;
  contact(r,7209.498476689191);
  assert.deepEqual([p.x,p.distance,p.collisions,b.x],initial);
});
test('the same encounter does not score a second hit when its cooldown expires',()=>{
  const {r,p,b}=createHeld();
  contact(r,7209.498476689191);
  const count=p.collisions, once=p.impact, station=p.distance;
  p.cooldown=0;
  p.x-=.025;
  assert.ok(penetration(r,p,b)>0);
  contact(r,station-.66);
  assert.equal(p.collisions,count);
  assert.equal(p.impact,once);
  assert.equal(p.distance,station);
  assert.ok(penetration(r,p,b)<=.02);
});
test('a blocked escape that stays held does not reverse sides on the next steering tick',()=>{
  const {r,p,b}=createHeld();
  p.x=.10318364561132641;
  b.x=-6.9;
  r.traffic.push({...b,body:{halfWidth:.4,front:1,rear:1,height:1.8},x:-3.5,
    distance:p.distance,tokyoShortcut:undefined,speed:p.speed,cooldown:0});
  const prior=p.collisions, station=p.distance, first=p.x;
  assert.ok(penetration(r,p,b)>1);
  contact(r,7209.498476689191);
  assert.equal(p.x,first,'the preferred side is physically blocked');
  p.x-=.04;
  const next=p.x;
  contact(r,station-.66);
  assert.equal(p.x,next,'the same held encounter must not jump across the bus instead');
  assert.equal(p.collisions,prior);
  assert.equal(p.distance,station);
});

test('a reused traffic car does not inherit the previous encounter side after recovery',()=>{
  const state=createHeld(), {r,p,b}=state;
  contact(r,7209.498476689191);
  assert.ok(p.x>1.2);
  clearRecoveryContacts(p);
  Object.assign(p,{distance:7210.159158922432,x:-2.3,tokyoShortcut:'B',cooldown:1.43});
  Object.assign(b,{distance:7215.730079364441,x:-6.9,cooldown:1.43});
  createHeld(state);
  assert.ok(penetration(r,p,b)>0.1);
  contact(r,7209.498476689191);
  assert.ok(p.x >= -3.2 && p.x < -2.3, 'new held encounter must keep its new nearer side');
  assert.ok(penetration(r,p,b)<=.02);
});
test('a rival encounter started on B does not get the main-traffic repair at rejoin',()=>{
  const r=createRace('tokyo',{mode:'classic'}),p=r.player,b=r.rivals[0];
  Object.assign(r,{phase:'racing',elapsed:90,traffic:[],rivals:[b],props:[]});
  Object.assign(p,{distance:8078,x:0,altitude:0,speed:61,cooldown:0,tokyoShortcut:'B'});
  Object.assign(b,{distance:8079,x:0,altitude:0,speed:24,cooldown:0,tokyoShortcut:'B',finishTime:null});
  contact(r,8077.4);
  assert.equal(p.collisions,1,'stock resolver registered the rival on the same B lane');
  Object.assign(p,{distance:8079.5,x:.05,altitude:0,speed:32,cooldown:1.4,tokyoShortcut:'B'});
  Object.assign(b,{distance:8080.1,x:-7,altitude:0,speed:28,cooldown:1.4,tokyoShortcut:undefined});
  assert.ok(penetration(r,p,b)>0);
  contact(r,8078.9);
  assert.equal(p.x,.05);
  assert.equal(p.collisions,1);
});
test('unheld world overlap does not report or introduce a new mixed-road encounter',()=>{
  const {r,p,b}=create();
  assert.ok(penetration(r,p,b)>.1);
  const original=[p.x,p.distance,p.collisions,b.x];
  contact(r,7209.498476689191);
  assert.deepEqual([p.x,p.distance,p.collisions,b.x],original);
});
