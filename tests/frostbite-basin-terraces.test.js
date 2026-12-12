import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFrostbiteCliffTerraces } from '../src/courses/frostbite-cliff-terraces.ts';
import { FROSTBITE_TRACK, frostbiteFrame } from '../src/courses/frostbite-race.ts';
import { trackRunoutFrame } from '../src/track-paths.ts';

test('Frostbite basin has raised glacier ledges on the inland side of its finish approach',()=>{
  const tiles=buildFrostbiteCliffTerraces(480,()=>0);
  try {
    for(const station of [12965,13345,13690,FROSTBITE_TRACK.length+165]){
      const {point,right}=station>FROSTBITE_TRACK.length
        ? trackRunoutFrame('frostbite-canyon',station) : frostbiteFrame(station);
      let wall=0, opposite=0;
      for(const g of tiles.values()){
        assert.ok(g.attributes.uv.array.includes(-1),'each linked ledge carries its ice mask');
        const p=g.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i)-point.x,z=p.getZ(i)-point.z;
          if(x*x+z*z>105**2 || p.getY(i)<15)continue;
          const cross=x*right[0]+z*right[2];
          if(cross < -40)wall++;
          if(cross > 40)opposite++;
        }
      }
      assert.ok(wall>=10, `glacier face missing near ${station} m`);
      assert.equal(opposite,0,'keep the outside vista open');
    }
  } finally {for(const g of tiles.values())g.dispose();}
});
