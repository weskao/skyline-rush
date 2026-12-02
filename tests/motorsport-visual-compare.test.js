import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedGeometry, compareVisualRecord } from '../scripts/motorsport-visual-compare.mjs';

const box = (x=0,y=0,width=.2,height=.1) => ({x,y,width,height});
const baseline = {surface:'home',locale:'en',quality:'low',track:'coast',mode:'classic',phase:'ready',carModel:'roadster',viewport:{width:1440,height:900,dpr:1},boxes:{dock:box(),start:box(),hidden:null}};
const after = {...baseline,boxes:{dock:box(0,0,.5,.1),start:box(.2,0),hidden:box()}};
const cases = [
  () => JSON.stringify(compareVisualRecord(baseline,after))===JSON.stringify({matched:true,changes:['dock','start']}),
  () => changedGeometry({a:box()},{a:box(.005)}).length===0,
  () => changedGeometry({a:null},{a:box()}).length===0,
  () => compareVisualRecord(baseline,{...after,locale:'zh-TW'}).matched===false,
  () => compareVisualRecord(baseline,{...after,viewport:{...after.viewport,dpr:.25}}).matched===false,
  () => compareVisualRecord(baseline,{...after,carModel:'other'}).changes.length===0
];

for (const [i, check] of cases.entries()) test('visual comparison contract ' + (i + 1), () => assert.ok(check()));
