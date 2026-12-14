import test from 'node:test';
import assert from 'node:assert/strict';
import {createSceneryKit} from '../src/world-tour-scenery.js';

test('Alpine 0.9 km frost touches only finite detailed left-wall colors, not geometry or road',()=>{
  const kit=createSceneryKit();
  for(const level of ['high','medium','low'])for(const chunk of [4,7,8,9,10]){
    const compare=finite=>kit.terrain('alpine',chunk,level==='low',true,null,false,finite,level);
    const base=compare(false),frost=compare(true);
    try{
      for(let bank=0;bank<2;bank++){
        const x=base.children[bank].geometry,y=frost.children[bank].geometry;
        assert.deepEqual(y.attributes.position.array,x.attributes.position.array);
        assert.deepEqual(y.index.array,x.index.array);
        const old=x.attributes.color.array,now=y.attributes.color.array;
        let changed=0;
        for(let i=0;i<old.length;i+=3){
          if(now[i]===old[i]&&now[i+1]===old[i+1]&&now[i+2]===old[i+2])continue;
          changed++;
          assert.ok(old[i]/1.22>=1.0399&&old[i]/1.22<1.305&&now[i+2]>old[i+2],
            'preserve drainage, wall caps and upper slope palette');
        }
        if(bank===0&&level!=='low'&&chunk>=7&&chunk<=9)assert.ok(changed>=15&&changed<100,
          'the frost should remain localized yet measurable on each affected wall section');
        else assert.equal(changed,0);
      }
    }finally{for(const root of [base,frost])root.traverse(o=>o.geometry?.dispose());}
  }
  kit.dispose();
});
