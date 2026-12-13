import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFrostbiteBasinHorizon } from '../src/courses/frostbite-basin-horizon.ts';

test('Frostbite finish ridges separate exposed cyan faces from the pale snow cap', () => {
  const profile=buildFrostbiteBasinHorizon(480,()=>0);
  try {
    let rows=0;
    for(const geo of profile.values()){
      const c=geo.attributes.color;
      assert.equal(c.count%8,0);
      for(let i=0;i<c.count;i+=8){
        const redBlue=j=>c.getX(i+j)/c.getZ(i+j);
        assert.ok(redBlue(1)<.34 && redBlue(2)<.28 && redBlue(3)<.46,
          'the fragmented front banks stay visibly bluer than their snow caps');
        assert.ok(redBlue(4)>.83 && c.getZ(i+4)>c.getZ(i+2), 'retain a bright snow edge above the ice');
        rows++;
      }
    }
    assert.equal(rows,54,'retain all six nine-row terrain silhouettes');
  }finally{
    for(const g of profile.values())g.dispose();
  }
});
