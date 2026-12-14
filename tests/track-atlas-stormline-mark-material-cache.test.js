import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, MeshBasicMaterial, DoubleSide, FrontSide } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { sampleStormlineRoad } from '../src/courses/stormline-course-graph.ts';

const kinds = {
  'kerb-rails': { color:0x39d6ed, transparent:false, opacity:1 },
  'kerb-glow': { color:0xb45beb, transparent:true, opacity:.65 },
  'lane-guides': { color:0x9bcddb, transparent:false, opacity:1 },
};
function markMaterials(group, key) {
  const mats=[];
  group.traverse(o=>{if(o.name.startsWith(`stormline:${key}:`))mats.push(o.material);});
  return mats;
}

test('a full Stormline race shares exact glow and guide materials without reordering opaque rails, owning each only until the race exits', () => {
  const tracks = [createStormlineRaceScene(new Scene()), createStormlineRaceScene(new Scene())];
  try {
    const pooled=new Set(), rails=new Set();
    for(const [key,value] of Object.entries(kinds)) {
      const mats=markMaterials(tracks[0].group,key);
      assert.ok(mats.length>40,key+' must be exercised across the route');
      const ownRails=key==='kerb-rails';
      assert.equal(new Set(mats).size,ownRails?mats.length:1,
        ownRails?'opaque rail material IDs preserve the per-chunk depth ordering':key+' should not allocate one material per streamed chunk');
      const mat=mats[0];
      assert.ok(mat instanceof MeshBasicMaterial);
      assert.equal(mat.color.getHex(),value.color);
      assert.equal(mat.transparent,value.transparent);
      assert.equal(mat.opacity,value.opacity);
      assert.equal(mat.side,key==='lane-guides'?DoubleSide:FrontSide);
      assert.equal(mat.depthWrite,true);
      assert.equal(mat.map,null);
      assert.notEqual(mat,markMaterials(tracks[1].group,key)[0],'different races must not borrow material ownership');
      if (ownRails) mats.forEach(m=>rails.add(m)); else pooled.add(mat);
    }
    let railDisposals=0;
    for (const mat of rails) mat.addEventListener('dispose',()=>railDisposals++);
    let disposals=0;
    for (const mat of pooled) mat.addEventListener('dispose',()=>disposals++);
    tracks[0].update(520,1,false,'high');
    tracks[0].hide();
    tracks[0].update(560,2,true,'low');
    assert.equal(disposals,0,'keep materials stable across hiding and quality switches');
    tracks[0].dispose();tracks[0].dispose();
    assert.equal(disposals,pooled.size,'free scene-owned cached materials once');
    assert.equal(railDisposals,rails.size,'each chunk releases its independently sorted opaque rail');
  } finally { tracks.forEach(t=>t.dispose()); }
});

test('an independently created Stormline chunk owns, and releases, its plain mark materials',()=>{
  const chunk=createStormlineChunk('night-start',0,300,sampleStormlineRoad,'medium');
  let disposals=0;
  try {
    for (const key of Object.keys(kinds)) {
      const [m]=markMaterials(chunk.group,key);
      assert.ok(m);
      m.addEventListener('dispose',()=>disposals++);
    }
  } finally { chunk.dispose();chunk.dispose(); }
  assert.equal(disposals,3);
});
