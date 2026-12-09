import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Box3, Mesh, MeshBasicMaterial, PlaneGeometry, Scene } from 'three';
import { createModelCache } from '../src/asset-model-loader.ts';
import { TRACK_ATLAS_MODELS } from '../src/model-manifest-track-atlas.ts';
import { atlasPlans } from '../src/track-atlas-placement.ts';
import { createTrackAtlasScene } from '../src/track-atlas-scene.ts';
import { UPCOMING_TRACKS } from '../src/upcoming-tracks.ts';
import { trackAssetPack } from '../src/track-asset-packs.ts';

const underlayNames = {
  'dune-tempest': 'Dune sand terrain',
  'monsoon-ruins': 'monsoon-jungle-river-valley-terrain',
  'skyfall-archipelago': 'Skyfall playable island terraces',
  'volcanic-crown': 'right-terrain',
  'stormline-megacity': 'city-floor',
  'frostbite-canyon': 'canyon-terrain',
};
const tick = () => new Promise(r => setTimeout(r, 3));

test('all exported GLBs match the committed provenance, hashes and budgets', () => {
  assert.match(execFileSync(process.execPath,['scripts/write-track-atlas-manifest.mjs','--check'],{encoding:'utf8'}), /12 texture-free atlas kits verified/);
});

test('released medium/high packs contain their own checksummed GLB, never on Low or a concept-only card', () => {
  for (const entry of Object.values(TRACK_ATLAS_MODELS)) {
    const id = entry.id.replace('track-atlas-', '');
    const find = quality => trackAssetPack(id, quality).assets.find(a => a.url === entry.url);
    assert.equal(find('low'), undefined, id);
    if (Object.hasOwn(UPCOMING_TRACKS,id)) {
      assert.equal(find('medium'), undefined, id);
      assert.equal(find('high'), undefined, id);
    } else {
      assert.equal(find('medium').sha256, entry.glb.sha256, id);
      assert.equal(find('high').bytes, entry.glb.bytes, id);
    }
  }
});

test('real GLBs mount all 48 station modules on a bounded surface, switch and dispose without repeated fetch', async () => {
  const scene = new Scene(), seen = [];
  const cache = createModelCache({baseUrl:'/',retainReleasedModels:()=>true,fetch:async u=>{
    seen.push(u);
    const data=await readFile('public'+u);
    return new Response(data);
  }});
  const layer = createTrackAtlasScene(scene,{baseUrl:'/',loadCache:async()=>cache});
  const geometry=new PlaneGeometry(1000,1000).rotateX(-Math.PI/2), material=new MeshBasicMaterial(), base=new Mesh(geometry,material);
  scene.add(base);
  for (const entry of Object.values(TRACK_ATLAS_MODELS)) {
    const id=entry.id.replace('track-atlas-', ''), plans=atlasPlans(id);
    for (const [n,options] of plans.entries()) {
      const a=options[0], origin={x:a.x,y:a.y,z:a.z};
      base.name=underlayNames[id] ?? 'test floor';
      base.position.set(0, -3, 0);
      const update=()=>layer.update(id,a.metres,'high',origin,true);
      update();
      for(let i=0;i<200 && !layer.root.visible;i++) { await tick();update(); }
      assert.ok(layer.root.visible, entry.id+':'+n);
      const stages=layer.root.children.filter(o=>o.visible);
      assert.equal(stages.length,1,entry.id);
      assert.equal(stages[0].name,'Atlas station '+n);
      assert.ok(stages[0].position.toArray().every(Number.isFinite));
      if (id === 'taipei' || id === 'cosmic') {
        let meshes=0;
        stages[0].traverse(o=>{if(o.isMesh)meshes++;});
        assert.ok(meshes<=2, 'the foundation is fused into an existing draw');
        assert.ok(stages[0].position.y> -1, 'visible body sits near the authored roadside level');
        assert.ok(new Box3().setFromObject(stages[0]).min.y<=-6, 'shell is grounded in the backdrop');
      }
      if (id === 'volcanic-crown' || id === 'skyfall-archipelago') {
        assert.ok(stages[0].position.y >= -.85,'the bank prop is readable from the roadway');
        assert.ok(new Box3().setFromObject(stages[0]).min.y < -8,'bank support sinks into the ground');
      }
      if (id === 'coastal' && n === 2) {
        assert.ok(stages[0].position.y >= -1.25, 'seawall coping follows the route verge rather than the bottom of the cliff');
        assert.ok(new Box3().setFromObject(stages[0]).min.y < -14, 'retaining wall extends down into the coastal rock profile');
      }
      if (id === 'canyon' || id === 'aurora') {
        const side = n % 2 ? -1 : 1, original = side * 38;
        assert.ok(Math.abs(layer.classicBackdropOffset(a.metres,original)) > Math.abs(original));
        assert.equal(layer.classicBackdropOffset(a.metres,-original),-original);
        const footing = stages[0].getObjectByName('Rock footing to backdrop ground');
        assert.ok(footing);
        assert.ok(Math.abs(stages[0].position.y + (footing.position.y - footing.scale.y / 2) * stages[0].scale.y + 6.06) < .001);
      }
    }
    if (underlayNames[id]) {
      // No supporting surface: never spawn an airborne or under-road prop.
      const a=plans[0][0];
      base.name='decorative wall, not ground';
      layer.update(id, a.metres,'high',{x:a.x,y:a.y,z:a.z},true);
      assert.equal(layer.root.visible,false,id);
    }
    layer.update(id,0,'low',{x:0,y:0,z:0},true);
    assert.equal(layer.root.children.length,0,id);
  }
  assert.equal(seen.length,12);
  assert.equal(new Set(seen).size,12);
  layer.dispose();
  layer.dispose();
  assert.ok(!scene.children.includes(layer.root));
  geometry.dispose(); material.dispose();
});

test('grounded geometry is built only for visited stations and released on leaving the atlas', async () => {
  const scene = new Scene();
  let fetches = 0;
  const cache = createModelCache({baseUrl:'/',retainReleasedModels:()=>true,fetch:async u=>{
    fetches++;
    return new Response(await readFile('public'+u));
  }});
  const layer = createTrackAtlasScene(scene,{baseUrl:'/',loadCache:async()=>cache});
  const id='taipei', plans=atlasPlans(id);
  const update=n=>{
    const a=plans[n][0];
    layer.update(id,a.metres,'high',{x:a.x,y:a.y,z:a.z},true);
  };
  update(0);
  for(let i=0;i<200 && !layer.root.visible;i++) { await tick();update(0); }
  assert.ok(layer.root.visible);
  assert.equal(layer.root.children.length,4);
  assert.equal(layer.root.children[3].children.length,0, 'distant kit has no prepared scene geometry');
  const drawMesh=stage=>{
    let solid;
    stage.traverse(o=>{if(o.isMesh&&!solid)solid=o;});
    return solid;
  };
  const first=drawMesh(layer.root.children[0]).geometry;
  let disposals=0;
  first.addEventListener('dispose',()=>disposals++);
  update(3);
  assert.ok(drawMesh(layer.root.children[3]));
  update(0);
  assert.equal(drawMesh(layer.root.children[0]).geometry,first,'same visit reuses merged geometry');
  layer.update(id,0,'low',{x:0,y:0,z:0},true);
  assert.equal(disposals,1);
  update(0);
  for(let i=0;i<200 && !layer.root.visible;i++) { await tick();update(0); }
  assert.ok(layer.root.visible);
  assert.equal(fetches,1,'re-entry uses the parsed GLB cache');
  assert.equal(layer.root.children[3].children.length,0);
  layer.dispose();
});

test('shorter graph branches stream roadside landmarks by world proximity, not travelled metres', async () => {
  const id='skyfall-archipelago', plans=atlasPlans(id);
  const scene=new Scene();
  const cache=createModelCache({baseUrl:'/',retainReleasedModels:()=>true,fetch:async u=>
    new Response(await readFile('public'+u))});
  const layer=createTrackAtlasScene(scene,{baseUrl:'/',loadCache:async()=>cache});
  const geometry=new PlaneGeometry(1000,1000).rotateX(-Math.PI/2), material=new MeshBasicMaterial();
  const base=new Mesh(geometry,material);
  base.name=underlayNames[id];
  base.position.y=-3;
  scene.add(base);
  try {
    const landing=plans[3][0], origin={x:landing.x,y:landing.y,z:landing.z}, travelled=landing.metres-4500;
    const update=()=>layer.update(id,travelled,'high',origin,true,true);
    update();
    for(let i=0;i<120&&!layer.root.visible;i++){await tick();update();}
    assert.ok(layer.root.visible,'rejoined road scenery must stream after a flight skips kilometres');
    assert.equal(layer.root.children.find(o=>o.visible).name,'Atlas station 3');
    layer.update(id,landing.metres,'high',{x:landing.x,y:landing.y+400,z:landing.z},true,true);
    assert.equal(layer.root.visible,false,'travelled mileage cannot show a remote station on a lower island');
  } finally {
    layer.dispose(); geometry.dispose(); material.dispose();
  }
});
