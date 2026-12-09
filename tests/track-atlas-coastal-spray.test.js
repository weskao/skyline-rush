import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, MeshBasicMaterial } from 'three';
import { ShaderLib } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { batchStaticChunk } from '../src/world-tour-batching.ts';
import { detailSetPlan, skylinePulse, SPRAY } from '../src/world-tour-details.js';
import { trackPoint, trackFrame } from '../src/track-paths.ts';
import { terrainHeight } from '../src/world-tour-terrain-profile.js';

test('shore break trades four blinking boxes for one shared, depth-tested, batchable wave ribbon', () => {
  const kit=createSceneryKit(), first=kit.build('coastal','sea-spray'), second=kit.build('coastal','sea-spray');
  try {
    assert.equal(first.children.length,1);
    const a=first.children[0], b=second.children[0];
    assert.equal(a.geometry,b.geometry);
    assert.equal(a.material,b.material);
    assert.equal(a.material,kit.material(SPRAY,true),'same shared animation clock');
    assert.ok(a.material instanceof MeshBasicMaterial);
    assert.ok(a.material.depthTest&&a.material.depthWrite&&!a.material.transparent);
    const geometry=a.geometry, positions=geometry.getAttribute('position');
    assert.ok(new Set(Array.from({length:positions.count},(_,i)=>positions.getY(i))).size>8,
      'a segmented, curved wave crest, not a plane or box');
    assert.ok(geometry.index.count/3<=180);
    const shader={...ShaderLib.basic,uniforms:{diffuse:{value:new Color(SPRAY)}}};
    a.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/atlasSprayTravel/);
    assert.match(shader.fragmentShader,/discard/);
    assert.match(shader.fragmentShader,/atlasSprayFoam/);
    assert.equal(new MeshBasicMaterial().customProgramCacheKey().includes('spray'),false);
    const chunk=new Group();chunk.add(first,second,kit.build('coastal','sea-spray'));
    assert.equal(batchStaticChunk(chunk).drawBatches,1,'static instances pool in one draw');
  } finally { kit.dispose(); }
});

test('foam advances using the shared periodic clock, never moves to the protected land side or appears on Low', () => {
  const t=1.6;
  assert.ok(skylinePulse(t+.1).spray>skylinePulse(t).spray,'phase drives travel, not just brightness');
  assert.ok(Math.abs(skylinePulse(t+4.8).spray-skylinePulse(t).spray)<1e-8);
  let high=0,medium=0;
  for(let c=0;c<84;c++){
    const raw=detailSetPlan('coastal',c,'high').find(x=>x.kind==='sea-spray');
    assert.ok(detailSetPlan('coastal',c,'low').every(x=>x.kind!=='sea-spray'));
    assert.ok(detailSetPlan('coast',c,'high').every(x=>x.kind!=='sea-spray'));
    for(const item of detailSetPlan('coastal',c,'high',x=>x.kind==='sea-spray'&&x.side===1&&x.offset<120))
      if(item.kind==='sea-spray')assert.equal(item.side,1,'landmark blockers may not flip water-side foam');
    high+=Number(!!raw);medium+=Number(detailSetPlan('coastal',c,'medium').some(x=>x.kind==='sea-spray'));
  }
  assert.ok(high>medium&&medium>0);
});

test('foam crests follow the flat sea outside the coastal bank, not the high cliff profile', () => {
  const kit=createSceneryKit();
  try {
    for(const chunk of [38,43,45,48,51,52]){
      const {distance,offset,size}=detailSetPlan('coastal',chunk).find(x=>x.kind==='sea-spray');
      const wave=kit.build('coastal','sea-spray',size);
      kit.place(wave,'coastal',distance,offset,terrainHeight('coastal',distance,1,offset));
      assert.ok(wave.position.y >= -33 && wave.position.y < -32.9,
        `foam at ${Math.round(distance)} m sits at the shared sea plane, got y=${wave.position.y}`);
      assert.equal(wave.rotation.x,0);
      assert.equal(wave.rotation.z,0);
      const p=trackPoint('coastal',distance,true), f=trackFrame('coastal',distance,true);
      const coastward=((wave.position.x-p.x)*f.right[0]+(wave.position.z-p.z)*f.right[2])/(f.right[0]**2+f.right[2]**2);
      assert.ok(coastward-8*size >= 92,'full crest stays clear of the outer bank');
      kit.place(wave,'coastal',distance,offset,terrainHeight('coastal',distance,1,offset),false);
      assert.ok(wave.position.y > -30,'endless keeps its original road-relative scenery');
    }
  } finally { kit.dispose(); }
});
