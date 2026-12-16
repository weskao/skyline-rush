import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { buildFrostbiteCliffTerraces } from '../src/courses/frostbite-cliff-terraces.ts';
import { createCorridorHeight } from '../src/frostbite-corridor-height.ts';
import { FROSTBITE_CANYON_GRAPH } from '../src/courses/frostbite-canyon.ts';
import { frostbiteFrame } from '../src/courses/frostbite-race.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

test('two ice shelves at the rift exit close the bare middle gap but keep a natural fissure', () => {
  const ground=createCorridorHeight(), tiles=buildFrostbiteCliffTerraces(480,ground);
  try {
    const tile=tiles.get('4,-5'), p=tile.attributes.position, uv=tile.attributes.uv;
    const centres=Array.from({length:5},(_,i)=>{
      const {point,right}=frostbiteFrame(6990+(i-2)*21),off=57+i%3*4;
      return new Vector3(point.x+right[0]*off,point.y,point.z+right[2]*off);
    });
    const ledges=new Map();
    for(let i=0;i<p.count;i+=15){
      const vertices=Array.from({length:15},(_,j)=>new Vector3().fromBufferAttribute(p,i+j));
      const centre=vertices.slice(0,5).reduce((a,b)=>a.add(b),new Vector3()).multiplyScalar(.2);
      const j=centres.findIndex(c=>Math.hypot(centre.x-c.x,centre.z-c.z)<2);
      if(j<0)continue;
      assert.ok(!ledges.has(j));ledges.set(j,vertices);
      for(let k=0;k<5;k++){
        const f=vertices[k];
        assert.ok(f.y<ground(f.x,f.z)-1.6,'planted heelface');
        assert.equal(uv.getY(i+k+10),0,'snow tip stays unmarked');
      }
    }
    assert.deepEqual([...ledges.keys()],[1,2,3,4]);
    const crowns=(j)=>ledges.get(j).slice(10);
    const gaps=(a,b)=>Math.min(...crowns(a).flatMap(v=>crowns(b).map(p=>Math.hypot(v.x-p.x,v.z-p.z))));
    assert.ok(gaps(2,3)>2&&gaps(2,3)<5,`preserve a narrower fissure, not a filled-in canyon: ${gaps(2,3)}`);
    const routes=FROSTBITE_CANYON_GRAPH.edges.flatMap(({id})=>{
      const l=routeLength(FROSTBITE_CANYON_GRAPH,id),n=Math.ceil(l/5);
      return Array.from({length:n+1},(_,i)=>sampleRoute(FROSTBITE_CANYON_GRAPH,id,l*i/n).point);
    });
    for(const i of [2,3])for(const v of ledges.get(i))
      assert.ok(routes.every(([x,,z])=>Math.hypot(v.x-x,v.z-z)>45),'the rim stays out of every driving and flying corridor');
  }finally{for(const g of tiles.values())g.dispose();}
});
