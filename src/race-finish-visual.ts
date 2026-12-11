import * as THREE from 'three';
import { block, material } from './car-model.js';
import { t } from './i18n.ts';
import { fitText } from './sign-text.ts';

/** Give Cosmic's finish approach extra flight clearance without replacing any meshes. */
export function createFinishFlightClearance(
  posts: readonly THREE.Object3D[], beam: THREE.Object3D, sign: THREE.Object3D,
) {
  const originalPosts=posts.map(post=>({post,y:post.position.y,height:post.scale.y}));
  const beamY=beam.position.y,signY=sign.position.y;
  let raised=false;
  return (trackId:string,endless:boolean)=>{
    const next=trackId==='cosmic'&&!endless;
    if(next===raised)return false;
    raised=next;
    const rise=raised?8:0;
    for(const {post,y,height} of originalPosts){
      post.position.y=y+rise/2;
      post.scale.y=height+rise;
    }
    beam.position.y=beamY+rise;
    sign.position.y=signY+rise;
    return true;
  };
}

export function createRaceFinishVisual(scene:THREE.Scene) {
  const finish=new THREE.Group();
  finish.name='Race finish gantry';
  const finishMat=material('#d1d6d3');
  const posts=[-13,13].map(x=>block(finish,finishMat,x,7,0,.6,14,.6));
  const beam=block(finish,finishMat,0,13,0,26,1.2,.7);
  const checkBlack=material('#17232f');
  for(let i=0;i<20;i++)block(finish,i%2?finishMat:checkBlack,i*1.25-11.9,.035,0,1.25,.025,3);
  const signCanvas=document.createElement('canvas');
  signCanvas.width=1024;
  signCanvas.height=128;
  const ctx=signCanvas.getContext('2d');
  const signTexture=new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace=THREE.SRGBColorSpace;
  const paintFinish=(locale:string)=>{
    if(!ctx)return;
    ctx.fillStyle='#182c39';
    ctx.fillRect(0,0,1024,128);
    ctx.fillStyle='#f6f0e5';
    ctx.textAlign='center';
    fitText(ctx,t('sign.finish',undefined,locale),512,88,960,64,locale);
    signTexture.needsUpdate=true;
  };
  const finishSign=new THREE.Mesh(new THREE.PlaneGeometry(18,2.25),
    new THREE.MeshBasicMaterial({map:signTexture,side:THREE.DoubleSide}));
  finishSign.position.set(0,12.9,.4);
  finish.add(finishSign);
  scene.add(finish);
  return {finish,paintFinish,updateFinishClearance:createFinishFlightClearance(posts,beam,finishSign),
    disposeFinishTexture:()=>signTexture.dispose()};
}
