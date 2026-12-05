import { Mesh, Vector3, type Object3D } from 'three';
import { skyfallDeckHeightAt } from './skyfall-visual-surface.ts';
import type { GraphRenderTravel } from '../course-render-pose.ts';

const vertex = new Vector3(), support = new Vector3(), normal = new Vector3();

/** Correct small visual penetrations caused by local steering lean, nitro pitch
 * or the triangulated grade. Measure the real tyre mesh, never a magic lift.
 * Airborne, falling and finish-runout poses remain under their existing rules. */
export function skyfallWheelContactLift(mesh: Object3D, travel: GraphRenderTravel,
  origin: readonly number[], frame: {up: readonly number[]}): number {
  if(travel.altitude > .05 || travel.altitude < -.05 || travel.runout > 0) return 0;
  const wheels = mesh.userData.wheels as Object3D[] | undefined;
  if(!wheels?.length)return 0;
  normal.fromArray(frame.up);
  if(normal.y < .5)return 0;
  mesh.updateWorldMatrix(true,true);
  let lift=0;
  for(const wheel of wheels){
    const tire=wheel.children[0];
    if(!(tire instanceof Mesh))continue;
    const positions=tire.geometry.getAttribute('position');
    if(!positions)continue;
    let lowest=Infinity;
    for(let i=0;i<positions.count;i++){
      vertex.set(positions.getX(i),positions.getY(i),positions.getZ(i)).applyMatrix4(tire.matrixWorld);
      const h=vertex.dot(normal);
      if(h<lowest){lowest=h;support.copy(vertex);}
    }
    const x=support.x+origin[0],y=support.y+origin[1],z=support.z+origin[2];
    const road=skyfallDeckHeightAt(travel.edgeId,travel.localS,x,z,y);
    if(road!==undefined)lift=Math.max(lift,(road-y)/normal.y);
  }
  // Only correct small mesh-contact errors. Large geometry problems should be
  // found by the surface/raycast tests, not concealed by a floating vehicle.
  return lift > .001 && lift < .45 ? lift : 0;
}
