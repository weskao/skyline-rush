import * as THREE from 'three';
import { block, material } from './car-model.js';

const CHECKER_COLUMNS = 16;
const CHECKER_ROWS = 2;
const CHECKER_CELL_SIZE = 1.25;

function finishCheckerTexture() {
  const columns = CHECKER_COLUMNS, rows = CHECKER_ROWS;
  const black = [20, 20, 20, 255], chalk = [235, 235, 235, 255];
  const texels = new Uint8Array(columns * rows * 4);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      texels.set((x + y) % 2 ? chalk : black, (y * columns + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(texels, columns, rows);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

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
  const beam=block(finish,material('#34404a'),0,13,0,26,1.2,.7);
  const checkBlack=material('#17232f');
  for(let i=0;i<20;i++)block(finish,i%2?finishMat:checkBlack,i*1.25-11.9,.035,0,1.25,.025,3);
  const signTexture = finishCheckerTexture();
  const finishSign=new THREE.Mesh(new THREE.PlaneGeometry(CHECKER_COLUMNS*CHECKER_CELL_SIZE,CHECKER_ROWS*CHECKER_CELL_SIZE),
    new THREE.MeshBasicMaterial({map:signTexture,side:THREE.DoubleSide}));
  finishSign.name='Race finish checker banner';
  finishSign.position.set(0,12.9,.4);
  finish.add(finishSign);
  scene.add(finish);
  return {finish,updateFinishClearance:createFinishFlightClearance(posts,beam,finishSign),
    disposeFinishTexture:()=>signTexture.dispose()};
}
