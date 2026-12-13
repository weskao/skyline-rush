import { Vector3 } from 'three';

/** Project the actual showcase vehicles for render inspection, outside the frame loop. */
export function inspectShowcase(camera, player, rivals, smoothLook, showroomClearShare, projectedCarBounds) {
  camera.updateMatrixWorld(true);
  return [player,...rivals].map((mesh,i)=>{
    const projected=mesh.getWorldPosition(new Vector3()).project(camera);
    const body=mesh.userData.body,vertices=body.geometry.attributes.position;
    const point=new Vector3();
    let minX=Infinity,maxX=-Infinity;
    for(let j=0;j<vertices.count;j++) {
      point.fromBufferAttribute(vertices,j).applyMatrix4(body.matrixWorld).project(camera);
      minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);
    }
    return {name:i===0?'YOU':'RIVAL '+i,visible:mesh.visible,
      x:projected.x,y:projected.y,z:projected.z,
      screenWidth:maxX-minX,jetsVisible:mesh.userData.jets.visible,
      worldY:mesh.position.y,
      ...(i===0?{bodyClearShare:showroomClearShare(camera.position,smoothLook,camera),
        carBounds:(() => {
          const bounds=projectedCarBounds(camera.position,smoothLook,true,undefined,camera.fov);
          return bounds;
        })()}:{})};
  });
}
