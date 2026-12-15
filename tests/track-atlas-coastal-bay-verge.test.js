import test from 'node:test';
import assert from 'node:assert/strict';
import { detailPlan, landmarkSafePlan, roadObstacles } from '../src/world-tour-scene.js';
import { isSolidProp, SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';

test('Sheltered Bay clears decorative clutter and uses scrub in the measured inland hut slots',()=>{
  const removed={palm:0,pier:0};
  const omit=item=>item.distance>=6650&&item.distance<10520&&!isSolidProp(item)&&
    (item.kind==='palm'||item.kind==='pier'&&item.side===-1);
  const bay=item=>item.distance>=6650;
  const scrubSites=new Set([7178,9014,9145]);
  const replacement=item=>item.kind==='beach-hut'&&item.side===-1&&!isSolidProp(item)
    &&scrubSites.has(Math.round(item.distance));
  // The finish-dune review separately cleared these two measured inland props.
  const runoutSites=new Map([[10027,'sea-wall'],[10104,'beach-hut']]);
  const runout=item=>item.side===-1&&!isSolidProp(item)&&runoutSites.get(Math.round(item.distance))===item.kind;
  // The known, non-solid buoy on the seaward bluff was removed separately.
  const bluffBuoy=item=>item.side===1&&item.kind==='buoy'&&item.slot===3&&item.offset===24
    &&item.distance>=8978.6&&item.distance<8978.7&&!isSolidProp(item);
  // The second marker sits on the inland slope, independently of the offshore-right buoy.
  const inlandBuoy=item=>item.side===-1&&item.kind==='buoy'&&item.slot===2&&item.offset===28
    &&item.distance>=9191.5&&item.distance<9191.6&&!isSolidProp(item);
  const nextInlandBuoy=item=>item.side===-1&&item.kind==='buoy'&&!isSolidProp(item)&&(
    (item.slot===0&&item.offset===21&&item.distance>=9262.01&&item.distance<9262.02)
    || (item.slot===2&&item.offset===22&&item.distance>=9312.18&&item.distance<9312.19)
    || (item.slot===3&&item.offset===23&&item.distance>=9339.48&&item.distance<9339.49));
  // The native 8.900/8.940 km tests isolated these inland decorative walls individually.
  const duneWalls=new Map([[8958,2],[8984,3],[9214,3]]);
  const omitDuneWall=item=>item.side===-1&&item.kind==='sea-wall'&&!isSolidProp(item)
    &&duneWalls.get(Math.round(item.distance))===item.slot;
  // The real 9.880 km approach showed the inland hut's blind wall blocking the dune.
  const omitFinishHut=item=>item.side===-1&&item.kind==='beach-hut'&&item.slot===2
    &&item.offset===42&&item.distance>=9907.7&&item.distance<9907.8&&!isSolidProp(item);
  const expected=items=>items.filter(bay)
    .filter(item=>!omit(item)&&!runout(item)&&!bluffBuoy(item)&&!inlandBuoy(item)&&!nextInlandBuoy(item)&&!omitDuneWall(item)&&!omitFinishHut(item))
    .map(item=>replacement(item)?{...item,kind:'coastal-scrub'}:item);
  const changed=[];
  for(let chunk=54;chunk<=88;chunk++){
    const original=landmarkSafePlan('coastal',chunk,false,true);
    changed.push(...original.filter(replacement).map(item=>Math.round(item.distance)));
    for(const item of original.filter(omit))removed[item.kind]++;
    assert.deepEqual(detailPlan('coastal',chunk,'high',true,true).filter(bay),expected(original),`high at ${chunk*SCENERY_CHUNK_METRES}`);
    assert.deepEqual(detailPlan('coastal',chunk,'medium',true,true).filter(bay),
      expected(detailPlan('coastal',chunk,'medium',true,false)));
    assert.deepEqual(detailPlan('coastal',chunk,'high',true,false),original);
    assert.deepEqual(detailPlan('coastal',chunk,'low',true,true),detailPlan('coastal',chunk,'low',true,false));
  }
  assert.deepEqual(changed,[7178,9014,9145]);
  assert.ok(removed.palm>=10&&removed.pier>=5,JSON.stringify(removed));
  assert.deepEqual(roadObstacles('coastal'),[]);
});
