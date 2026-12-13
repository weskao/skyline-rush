import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene} from 'three';
import {createSkyfallWorld} from '../src/courses/skyfall-world.ts';

test('flight islands share one low-poly treeline inside their existing turf footprint',()=>{
  const world=createSkyfallWorld(new Scene(),'high'), medium=createSkyfallWorld(new Scene(),'medium'), low=createSkyfallWorld(new Scene(),'low');
  const focus=w=>{
    w.setFocus([{edgeId:'c-air',localS:750},{edgeId:'approach',localS:200}]);
    return w.group.children.flatMap(c=>c.children).filter(m=>m.name==='Skyfall playable island terraces');
  };
  try {
    const all=focus(world), mid=focus(medium);
    const flight=all.filter(m=>m.userData.flightIslandCount);
    const ground=all.filter(m=>!m.userData.flightIslandCount);
    assert.ok(flight.length && ground.length);
    assert.equal(new Set(flight.map(m=>m.geometry)).size,1);
    assert.ok(ground.every(m=>m.geometry!==flight[0].geometry),'do not change the ground island crown');
    const old=ground[0].geometry, g=flight[0].geometry;
    const p=g.attributes.position, c=g.attributes.color, first=old.attributes.position.count;
    assert.ok(p.count>first&&p.count-first<=240);
    assert.equal(c.count,p.count);
    assert.ok(g.index.count-old.index.count<=1300);
    let h=0;
    for(let i=first;i<p.count;i++){
      assert.ok(Math.hypot(p.getX(i),p.getZ(i))<.93,'tree vertices must stay inside the island base footprint');
      assert.ok(p.getY(i)>=0&&p.getY(i)<8);
      h=Math.max(h,p.getY(i));
    }
    assert.ok(h>4,'distant leafy silhouette');
    assert.ok(mid.some(m=>m.userData.flightIslandCount&&m.geometry.attributes.position.count===p.count));
    assert.ok(focus(low).every(m=>!m.userData.flightIslandCount));
  }finally{world.dispose();medium.dispose();low.dispose();}
});
