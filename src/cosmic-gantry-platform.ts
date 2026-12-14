import { BoxGeometry, BufferAttribute, Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import type { BufferGeometry, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COSMIC_DETAIL_GATE_MOUNT as MOUNT } from './cosmic-flight-gate-layout.ts';
import { trackFrame } from './track-paths.ts';

let cached:BufferGeometry | undefined;
function platformGeometry() {
  if(cached)return cached;
  const pieces:BoxGeometry[]=[];
  const part=(x:number,y:number,z:number,w:number,h:number,d:number,tone:string,tilt=0)=>{
    const geo=new BoxGeometry(w,h,d).rotateZ(tilt).translate(x,y,z);
    const color=new Color(tone),count=geo.getAttribute('position').count;
    const values=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(values,3*i);
    geo.setAttribute('color',new BufferAttribute(values,3));
    pieces.push(geo);
  };
  // Short, closed industrial platform, not a painted roadway or a new flight route.
  part(0,-1.25,0,62,2.5,76,'#555c73');
  for(const side of [-1,1]){
    part(side*29.9,-3.05,0,2.1,2.5,76,'#3c4057');
    if(side<0)part(0,1.1,-37,58,2.2,2.1,'#373b55');
    for(const z of [-22,22]){
      part(side*21.8,-11.5,z,6.2,20,7.2,'#424659');
      if(side<0||z<0)part(side*25.3,-5.5,z,12,2.4,5.2,'#606277',side*.57);
    }
    // Pale metal on the six existing side inserts, not an emissive guidance light.
    for(const z of [-25,0,25])part(side*32.1,-2.8,z,.28,.75,6.4,'#e3cffb');
  }
  // Closed, unlit machinery rises away from the approach. It cannot read as a flight lane.
  part(-24,1.7,29,14,3.4,14,'#515c6f');
  part(-24,2.4,12,14,4.8,16,'#596578');
  part(-24,3.1,-6,14,6.2,16,'#626c81');
  cached=mergeGeometries(pieces);
  pieces.forEach(geo=>geo.dispose());
  return cached;
}

export function createCosmicGantryPlatform(start:number,end:number,material:MeshStandardMaterial) {
  if(MOUNT.at<start||MOUNT.at>=end)return null;
  const frame=trackFrame('cosmic',MOUNT.at);
  const right=new Vector3(...frame.right),up=new Vector3(...frame.up);
  const point=new Vector3(frame.point.x,frame.point.y,frame.point.z)
    .addScaledVector(right,MOUNT.side*MOUNT.offset).addScaledVector(up,MOUNT.rise);
  const matrix=new Matrix4().makeBasis(right,up,new Vector3(...frame.forward).negate())
    .multiply(new Matrix4().makeRotationY(-MOUNT.side*Math.PI*.5+MOUNT.yaw))
    .scale(new Vector3().setScalar(MOUNT.scale)).setPosition(point);
  const platform=new InstancedMesh(platformGeometry(),material,1);
  platform.name='Cosmic maintenance ring platform';
  platform.userData.batchCount=1;
  platform.setMatrixAt(0,matrix);
  platform.instanceMatrix.needsUpdate=true;
  platform.computeBoundingSphere();
  return platform;
}
