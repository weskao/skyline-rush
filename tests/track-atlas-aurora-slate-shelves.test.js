import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuroraShelfGeometry} from '../src/aurora-escarpment.ts';

test('Aurora shelves expose dark irregular slate while snow still covers the roadward toe and upper ledges',()=>{
  const g=createAuroraShelfGeometry();
  try{
    const c=g.attributes.color, p=g.attributes.position;
    assert.equal(p.count,60);
    assert.equal(g.index.count/3,106); // 90 surface + 8 on each closed end
    assert.equal(c.count,p.count);
    const luma=i=>.2126*c.getX(i)+.7152*c.getY(i)+.0722*c.getZ(i);
    const sample=range=>Array.from({length:6},(_,r)=>range.map(j=>luma(r*10+j))).flat();
    const exposed=sample([2,3,4,5]), shelf=sample([6,7,8]), toes=sample([0,1]);
    assert.ok(exposed.filter(v=>v<.10).length>=12,'visible slate is darker than mixed powder');
    assert.ok(toes.every(v=>v>.34),'preserve the bright curb and snow edge');
    assert.ok(Math.min(...shelf)<.31&&Math.max(...shelf)>.46,'upper ledges alternate rock cuts and deposited snow');
    assert.ok(c.array.every(v=>v>=0&&v<=1),'palette is bounded linear color');
  }finally{g.dispose();}
});
