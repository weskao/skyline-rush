import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { STORMLINE_TRACK, stormlineFrame } from '../src/courses/stormline-megacity-race.ts';
import { SHORTCUT_HALF_WIDTH, SHORTCUT_TOLERANCE } from '../src/game.js';
import { DECK_DEPTH } from '../src/road-falls.ts';

test('playable shortcut slab undersides use absolute coordinates without changing a collidable deck top',()=>{
  const race=createStormlineRaceScene(new Scene());
  try {
    const sections=STORMLINE_TRACK.sections.filter(s=>s.type==='shortcut'&&s.deck);
    const decks=race.group.children.filter(x=>x.name==='shortcut-deck');
    assert.equal(decks.length,sections.length);
    assert.equal(decks.length,2);
    for(const [i,deck] of decks.entries()){
      const s=sections[i], p=deck.geometry.attributes.position, uv=deck.geometry.attributes.uv;
      assert.ok(uv,'the actual playable deck, not the unused alternate shell, needs soffit coordinates');
      const rows=Math.max(1,Math.ceil((s.to-s.from)/6));
      const n=(rows+1)*2, frame=stormlineFrame(s.from);
      assert.equal(p.count,4*n+8,'the shell has two independent hard-edged caps');
      assert.equal(deck.geometry.index.count,rows*24+12,'four end triangles share the same draw');
      assert.ok(Number.isInteger(n));
      const offset=(side,drop)=>new Vector3(frame.point.x,frame.point.y,frame.point.z)
        .addScaledVector(new Vector3(...frame.right),s.x+side*SHORTCUT_HALF_WIDTH)
        .addScaledVector(new Vector3(...frame.up),s.altitude-SHORTCUT_TOLERANCE+drop);
      assert.equal(uv.count,p.count);
      assert.deepEqual([uv.getY(0),uv.getY(1)],[4,4],'the top is excluded from the soffit shader');
      assert.deepEqual([uv.getY(2*n),uv.getY(2*n+1)],[-1,1]);
      assert.deepEqual([uv.getY(n),uv.getY(n+1)],[2,3]);
      assert.ok(new Vector3().fromBufferAttribute(p,0).distanceTo(offset(-1,0))<.001);
      assert.ok(new Vector3().fromBufferAttribute(p,2*n).distanceTo(offset(1,-DECK_DEPTH))<.001);
      assert.ok(Math.abs(uv.getX(n-1)-s.to)<.04,'coordinates reach the actual shortcut end');
      {
        const tail=Array.from(deck.geometry.index.array.slice(-12));
        const caps=Array.from({length:8},(_,j)=>new Vector3().fromBufferAttribute(p,4*n+j));
        assert.deepEqual(tail,[0,2,1,0,3,2,4,5,6,4,6,7].map(j=>j+4*n));
        for(const [k,station] of [s.from,s.to].entries()){
          const f=stormlineFrame(station);
          const back=new Vector3(...f.right).cross(new Vector3(...f.up));
          const tri=tail.slice(6*k,6*k+3).map(j=>caps[j-4*n]);
          const normal=tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize();
          assert.ok(normal.dot(back)*(k===0 ? 1 : -1)>.999,'end face points outward');
          for(let j=0;j<4;j++){
            const v=4*n+4*k+j;
            assert.ok(Math.abs(uv.getX(v)-station)<.001);
            assert.ok(uv.getY(v)>4.5,'end face gets its own UV range, never the collidable deck top');
          }
        }
      }
      assert.equal(deck.material, decks[0].material);
      assert.ok(deck.material.depthWrite&&!deck.material.transparent);
    }
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    decks[0].material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/stormlineSoffitGuide/);
    assert.match(shader.fragmentShader,/stormlineEndFaceBand/);
    assert.match(shader.fragmentShader,/stormlineCrossmember/);
    assert.match(shader.fragmentShader,/abs\(vStormlineSoffit\.y\) <= 1\./, 'ribs are underside-only');
    assert.deepEqual(shader.uniforms.atlasStormlineFirstSoffitSpan.value,[sections[0].from,sections[0].to]);
    assert.match(shader.fragmentShader,/stormlineDeckLuminance/);

    race.update(2600,1,true,'high');
    assert.equal(shader.uniforms.atlasStormlineSoffit.value,1);
    race.update(2600,5,false,'low');
    assert.equal(shader.uniforms.atlasStormlineSoffit.value,0,'Low preserves the original deck appearance');
  } finally { race.dispose(); }
});
