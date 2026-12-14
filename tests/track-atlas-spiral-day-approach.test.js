import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { createSpiralKit } from '../src/spiral-scenery.ts';
import { createSpiralSkyLife, SKY_LIFE_NODES } from '../src/spiral-sky-life.ts';
import { SPIRAL_NODES, SPIRAL_NODE_RADIUS, spiralSceneryPlan } from '../src/spiral-scenery-plan.ts';
import { SKY_LENGTH, skyPoint } from '../src/sky-track.ts';

function rig() {
  const source = new Group(), road = new Group(), landmark = new Group();
  const geometry = new BoxGeometry(), material = new MeshStandardMaterial();
  for (const name of [...SPIRAL_NODES,'tower','tower_far',...SKY_LIFE_NODES]) {
    const m = new Mesh(geometry,material); m.name=name; source.add(m);
  }
  const kit = createSpiralKit(source,{road,landmark,replaced:[]});
  const life = createSpiralSkyLife(source,{road,clock:{value:72},plan:kit.plan});
  const owner = road.getObjectByName('Sky Spiral kit');
  const sky = road.getObjectByName('Sky Spiral sky life');
  const station = owner.getObjectByName('station');
  const visible = mesh => [...mesh.instanceMatrix.array.slice(0,mesh.count*16)];
  const snapshot = parent => parent.children.map(m=>[m.name,m.count,visible(m)]);
  return {kit,life,owner,sky,station,visible,snapshot};
}

test('finite day Sky Spiral frames the approach using only two existing station slots', () => {
  const {kit,station,owner,snapshot} = rig();
  kit.stream(1651,false);
  const old = snapshot(owner);
  const oldPlan = kit.plan();
  kit.stream(1651,false,true);
  const current = snapshot(owner);
  assert.equal(station.count,12);
  assert.equal(station.instanceMatrix.count,12);
  const legacy = old.find(([n])=>n==='station')[2], active = current.find(([n])=>n==='station')[2];
  assert.deepEqual(active.slice(0,160),legacy.slice(0,160));
  const expected = [[105.90709588,24.77137609,-1747.66261719],[182.259323,28.552478,-1791.918591]];
  for (const [i, ground] of expected.entries()) {
    const center = active.slice((10+i)*16+12,(10+i)*16+15);
    assert.ok(center.every((v,j)=>Math.abs(v-ground[j])<.001), 'existing station moved into its authored daylight placement');
    let distance = Infinity;
    for(let m=0;m<=SKY_LENGTH+180;m+=.5){
      const point=skyPoint(m); distance=Math.min(distance,Math.hypot(point.x-center[0],point.z-center[2]));
    }
    assert.ok(distance-SPIRAL_NODE_RADIUS.station>=15.99,'station cannot overhang any deck or runout, including other levels');
  }
  assert.deepEqual(current.filter(([n])=>n!=='station'),old.filter(([n])=>n!=='station'));
  const version = station.instanceMatrix.version;
  kit.stream(1660,false,true);
  assert.equal(station.instanceMatrix.version,version);
  kit.stream(1651,false,false);
  assert.deepEqual(snapshot(owner),old);
  assert.deepEqual(kit.plan(),oldPlan);
  kit.stream(SKY_LENGTH+1651,true,false);
  const endless = snapshot(owner);
  const endlessVersion=station.instanceMatrix.version;
  kit.stream(SKY_LENGTH+1651,true,true);
  assert.equal(station.instanceMatrix.version,endlessVersion);
  assert.deepEqual(snapshot(owner),endless);
  assert.deepEqual(kit.plan(),spiralSceneryPlan(1,true));
});

test('daylight stations do not change existing flyer locations, selection or uploads', () => {
  const stock=rig(), day=rig();
  for(let m=0;m<=SKY_LENGTH+180;m+=100){
    stock.kit.stream(m,false); day.kit.stream(m,false,true);
    stock.life.stream(m,false); day.life.stream(m,false);
    assert.deepEqual(day.snapshot(day.sky),stock.snapshot(stock.sky));
  }
});

