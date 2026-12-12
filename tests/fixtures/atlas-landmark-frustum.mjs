import { Box3, Frustum, Matrix4 } from 'three';

const bounds=new Box3(),frustum=new Frustum(),viewProjection=new Matrix4();
export function atlasLandmarkInFrustum(camera,landmark){
  camera.updateMatrixWorld();
  bounds.setFromObject(landmark);
  if(bounds.isEmpty())return false;
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  return frustum.intersectsBox(bounds);
}
