import test from 'node:test';
import assert from 'node:assert/strict';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { neonChunkPlan, neonSector, NEON_CHUNK_METRES } from '../src/neon-scenery-plan.ts';

test('only four finite far-side expressway towers receive wider footprints', () => {
  const widened = [];
  const route = classicRoadRoute('neon');
  for (let chunk=-1;chunk<=84;chunk++) {
    const rows = neonChunkPlan(chunk);
    assert.ok(neonChunkPlan(chunk,0).every(row=>row.footprintScale===undefined));
    for(const row of rows) if(row.footprintScale!==undefined) {
      const at = chunk * NEON_CHUNK_METRES + row.along;
      assert.equal(neonSector(at),'expressway');
      assert.ok(row.offset < -300);
      assert.equal(row.scale,undefined);
      assert.equal(row.span,undefined);
      const [x,z] = route.point(at,row.offset);
      // The decoded GLB parts' widest footprint after widening is <30 m.
      assert.equal(route.offset(x,z,130),Infinity);
      widened.push([Math.round(at/NEON_CHUNK_METRES*4),row.piece,row.footprintScale]);
    }
  }
  assert.deepEqual(widened,[
    [120,'skyline_tower_a',1.2],
    [121,'skyline_tower_a',1.2],
    [125,'skyline_tower_c',1.2],
    [126,'skyline_tower_b',1.2],
  ]);
});

