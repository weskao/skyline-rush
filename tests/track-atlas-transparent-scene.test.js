import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,Scene} from 'three';
import {measureDirectOpaqueAvatarCoverage,countAvatarOverlay} from './fixtures/atlas-depth-mask.mjs';

const rgb=(...xs)=>Uint8Array.from(xs.flatMap(x=>[x,x,x,255]));
test('visible silhouette ignores background and quantifies weak and strong foreground tint separately',()=>{
  const mask=rgb(255,255,255,0,0);
  const clear=rgb(40,40,40,40,40);
  const drawn=rgb(47,63,97,200,88);
  assert.deepEqual(countAvatarOverlay(mask,clear,drawn),{pixels:3,touched:2,strong:1,maxDelta:57});
  assert.throws(()=>countAvatarOverlay(mask,clear,drawn.subarray(0,16)),RangeError);
});

test('transparent pass hides only outside effects after the depth silhouettes and restores materials on failure',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),g=new BoxGeometry(),avatar=new Group();
  const base=new MeshBasicMaterial(),fog=new MeshBasicMaterial({opacity:.6,transparent:true,depthWrite:false});
  const shell=new Mesh(g,base), ground=new Mesh(g,base), vfx=new Mesh(g,fog), brakeGlow=new Mesh(g,fog);
  avatar.add(shell,brakeGlow);scene.add(avatar,ground,vfx);
  let target={name:'original'},p=0,failAt=Infinity;const saved=target;
  const renderer={
    autoClear:false,getDrawingBufferSize:v=>v.set(1,1),getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},
    render(){
      p++;
      if(p>=4){
        assert.equal(vfx.visible,p===4);
        assert.ok(ground.visible&&brakeGlow.visible&&shell.material===base);
      }
      if(p===failAt)throw Error('overlay render failed');
    },
    readRenderTargetPixels(_target,_x,_y,_w,_h,buf){
      buf.set(rgb(p<=3?255:p===4?103:39));
    },
  };
  try{
    assert.deepEqual(measureDirectOpaqueAvatarCoverage(renderer,scene,camera,avatar,true),
      {expected:1,visible:1,missing:0,overlay:{pixels:1,touched:1,strong:1,maxDelta:64}});
    p=0;failAt=5;
    assert.throws(()=>measureDirectOpaqueAvatarCoverage(renderer,scene,camera,avatar,true),/overlay render failed/);
    assert.equal(target,saved);
    assert.equal(renderer.autoClear,false);
    assert.ok(vfx.visible&&ground.visible&&brakeGlow.visible&&shell.material===base);
  }finally{g.dispose();base.dispose();fog.dispose();}
});

test('transparent audit cannot run without explicit full direct replay',()=>{
  const name=new URL('../scripts/verify-track-atlas-browser.mjs',import.meta.url);
  const env={...process.env,ATLAS_TRANSPARENT_CAR:'1',ATLAS_DEPTH_METHOD:'color'};
  const r=spawnSync(process.execPath,[name.pathname,'coastal'],{encoding:'utf8',env});
  assert.notEqual(r.status,0);
  assert.match(r.stderr,/Transparent car audit requires a full replay with direct depth/);
});
