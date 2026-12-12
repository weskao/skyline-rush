import {Color, MeshBasicMaterial, Vector2, WebGLRenderTarget} from 'three';

/** Compare two unlit, unblended silhouettes at the same camera and pixel centre. */
export function countDepthSilhouette(isolated, behindScene) {
  if(isolated.length!==behindScene.length||isolated.length%4)throw new RangeError('Depth masks require matching RGBA buffers');
  let expected=0,visible=0;
  for(let i=0;i<isolated.length;i+=4){
    if(isolated[i]<160)continue;
    expected++;
    if(behindScene[i]>=160)visible++;
  }
  return {expected,visible,missing:expected-visible};
}

/** Only inspect the opaque-visible car silhouette, not a bounding rectangle. */
export function countAvatarOverlay(mask, clear, drawn) {
  if(mask.length!==clear.length||mask.length!==drawn.length||mask.length%4)
    throw new RangeError('Overlay probes require matching RGBA buffers');
  let pixels=0,touched=0,strong=0,maxDelta=0;
  for(let i=0;i<mask.length;i+=4){
    if(mask[i]<160)continue;
    pixels++;
    const d=Math.max(Math.abs(clear[i]-drawn[i]),Math.abs(clear[i+1]-drawn[i+1]),Math.abs(clear[i+2]-drawn[i+2]));
    if(d>=12)touched++;
    if(d>=48)strong++;
    maxDelta=Math.max(maxDelta,d);
  }
  return {pixels,touched,strong,maxDelta};
}

const black=new Color(0);
const white=new MeshBasicMaterial({color:0xffffff,toneMapped:false,fog:false});
const caches=new WeakMap();
const opaque=m=>m?.visible&&m.depthTest&&m.depthWrite&&m.opacity>=.9;

/**
 * Keep the genuine depth from opaque scenery, but discard its color. This
 * keeps shadow, bloom, FXAA and tone-mapped edge colours out of the result.
 * It only runs in browser QA and never changes the presented framebuffer.
 */
export function measureDirectOpaqueAvatarCoverage(renderer,scene,camera,avatar,inspectOverlay=false) {
  if(!renderer||!scene||!camera||!avatar)return {expected:0,visible:0,missing:0};
  const {x:w,y:h}=renderer.getDrawingBufferSize(new Vector2());
  if(!w||!h)return {expected:0,visible:0,missing:0};
  let cache=caches.get(renderer);
  if(!cache){
    cache={target:new WebGLRenderTarget(w,h),baseline:new Uint8Array(w*h*4),blocked:new Uint8Array(w*h*4)};
    caches.set(renderer,cache);
  }else if(cache.target.width!==w||cache.target.height!==h) {
    cache.target.setSize(w,h);
    cache.baseline=new Uint8Array(w*h*4);cache.blocked=new Uint8Array(w*h*4);
  }
  const members=new Set(),carMaterials=[],hidden=[],occluders=[];
  avatar.traverseVisible(o=>members.add(o));
  scene.traverseVisible(o=>{
    if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite))return;
    const parts=[o.material].flat();
    if(members.has(o)&&o.isMesh&&parts.every(m=>opaque(m)&&!m.isShaderMaterial))carMaterials.push([o,o.material]);
    else if(!members.has(o)&&parts.some(opaque))occluders.push(o);
    else hidden.push(o);
  });
  if(!carMaterials.length)return {expected:0,visible:0,missing:0};
  const prevTarget=renderer.getRenderTarget(), background=scene.background, autoClear=renderer.autoClear;
  const depthMaterials=new Map();
  let coverage;
  try{
    for(const [o,m] of carMaterials)o.material=Array.isArray(m)?m.map(()=>white):white;
    for(const o of hidden)o.visible=false;
    for(const o of occluders)o.visible=false;
    scene.background=black;renderer.autoClear=true;renderer.setRenderTarget(cache.target);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(cache.target,0,0,w,h,cache.baseline);
    for(const o of occluders){
      for(const m of [o.material].flat()){
        if(!m||depthMaterials.has(m))continue;
        depthMaterials.set(m,[m.colorWrite,m.depthWrite]);
        const writesDepth=opaque(m);
        m.colorWrite=false;
        if(!writesDepth)m.depthWrite=false;
      }
      o.visible=true;
    }
    // A later colorWrite:false draw can update depth but cannot erase a
    // white fragment that the avatar already wrote. Build depth first.
    for(const [o] of carMaterials)o.visible=false;
    renderer.render(scene,camera);
    for(const o of occluders)o.visible=false;
    for(const [o] of carMaterials)o.visible=true;
    scene.background=null;
    renderer.autoClear=false;
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(cache.target,0,0,w,h,cache.blocked);
    coverage=countDepthSilhouette(cache.baseline,cache.blocked);
  }finally{
    for(const [m,[colorWrite,depthWrite]] of depthMaterials){m.colorWrite=colorWrite;m.depthWrite=depthWrite;}
    for(const [o,m] of carMaterials){o.material=m;o.visible=true;}
    for(const o of hidden)o.visible=true;
    for(const o of occluders)o.visible=true;
    scene.background=background;renderer.autoClear=autoClear;renderer.setRenderTarget(prevTarget);
  }
  if(inspectOverlay)coverage.overlay=measureAvatarOverlay(renderer,scene,camera,members,cache,w,h,coverage.visible);
  return coverage;
}

/** Reversible raw-color A/B; the race does not step between draws. */
function measureAvatarOverlay(renderer,scene,camera,members,cache,w,h,visible) {
  const effects=[];
  scene.traverseVisible(o=>{
    if(members.has(o)||!(o.isMesh||o.isLine||o.isPoints||o.isSprite))return;
    if([o.material].flat().every(m=>m?.visible&&m.transparent))effects.push(o);
  });
  if(!effects.length||!visible)return {pixels:visible,touched:0,strong:0,maxDelta:0};
  if(cache.withEffects?.length!==cache.blocked.length){
    cache.withEffects=new Uint8Array(cache.blocked.length);
    cache.withoutEffects=new Uint8Array(cache.blocked.length);
  }
  const prevTarget=renderer.getRenderTarget(), autoClear=renderer.autoClear;
  try{
    renderer.autoClear=true;renderer.setRenderTarget(cache.target);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(cache.target,0,0,w,h,cache.withEffects);
    for(const o of effects)o.visible=false;
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(cache.target,0,0,w,h,cache.withoutEffects);
    return countAvatarOverlay(cache.blocked,cache.withoutEffects,cache.withEffects);
  }finally{
    for(const o of effects)o.visible=true;
    renderer.autoClear=autoClear;
    renderer.setRenderTarget(prevTarget);
  }
}
