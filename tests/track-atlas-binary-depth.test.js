import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene} from 'three';
import {countDepthSilhouette, measureDirectOpaqueAvatarCoverage} from './fixtures/atlas-depth-mask.mjs';

const rgba = (...pixels) => Uint8Array.from(pixels.flatMap(([r,g,b])=>[r,g,b,255]));
test('a depth mask checks the same white silhouette before and after opaque depth writes',()=>{
  const isolated=rgba([255,255,255],[184,184,184],[0,0,0],[120,120,120]);
  const noOcclusion=rgba([255,255,255],[186,186,186],[255,255,255],[0,0,0]);
  assert.deepEqual(countDepthSilhouette(isolated,noOcclusion),{expected:2,visible:2,missing:0});
  const covered=rgba([255,255,255],[0,0,0],[0,0,0],[0,0,0]);
  assert.deepEqual(countDepthSilhouette(isolated,covered),{expected:2,visible:1,missing:1});
  assert.throws(()=>countDepthSilhouette(isolated,covered.slice(0,8)),RangeError);
});
test('direct depth is an explicit full replay method and self-checks real opaque obstruction',()=>{
  const env={...process.env,ATLAS_DEPTH_METHOD:'direct'};
  for(const name of ['ATLAS_MEASURED_DRIVE','ATLAS_TOUR_DRIVE','ATLAS_CANYON_DRIVE','ATLAS_CANYON_FULL_DRIVE','ATLAS_AURORA_FULL_DRIVE','ATLAS_DUNE_DRIVE'])delete env[name];
  const command=new URL('../scripts/verify-track-atlas-browser.mjs',import.meta.url);
  const child=spawnSync(process.execPath,[command.pathname,'skyfall-archipelago'],{encoding:'utf8',env});
  assert.notEqual(child.status,0);
  assert.match(child.stderr,/Direct depth requires a full replay/);
  const fixture=readFileSync(new URL('./fixtures/track-atlas-run.html',import.meta.url),'utf8');
  assert.match(fixture,/measureDirectOpaqueAvatarCoverage/);
  assert.match(fixture,/directObstructed/);
});

test('the direct mask keeps real opaque depth, ignores VFX, and restores scene state even on failure',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),g=new BoxGeometry(),actor=new Group();
  const opaque=new MeshBasicMaterial(),light=new MeshBasicMaterial({transparent:true,opacity:.6,depthWrite:false});
  const shell=new Mesh(g,opaque), road=new Mesh(g,opaque),vfx=new Mesh(g,light), background=new Color(0x283454);
  actor.add(shell);scene.add(actor,road,vfx);scene.background=background;
  let target={name:'prior-target'}, fail=false, pass=0;
  const prior=target;
  const renderer={
    autoClear:false,getDrawingBufferSize:v=>v.set(1,1),getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},
    render(){
      assert.equal(vfx.visible,false);
      assert.notEqual(shell.material,opaque);
      assert.equal(road.visible,pass%3===1);
      assert.equal(shell.visible,pass%3!==1);
      assert.equal(renderer.autoClear,pass%3!==2);
      assert.equal(opaque.colorWrite,pass%3===0);
      assert.equal(opaque.depthWrite,true);
      if(fail&&pass%3===1)throw Error('test render failure');
      pass++;
    },
    readRenderTargetPixels(_target,_x,_y,_w,_h,buf){
      buf.fill(pass%3===1?255:0);
    },
  };
  assert.deepEqual(measureDirectOpaqueAvatarCoverage(renderer,scene,camera,actor),{expected:1,visible:0,missing:1});
  fail=true;
  assert.throws(()=>measureDirectOpaqueAvatarCoverage(renderer,scene,camera,actor),/test render failure/);
  assert.equal(scene.background,background);
  assert.equal(shell.material,opaque);
  assert.ok(road.visible&&vfx.visible&&opaque.colorWrite&&opaque.depthWrite);
  assert.equal(renderer.autoClear,false);
  assert.equal(target,prior);
  g.dispose();opaque.dispose();light.dispose();
});
