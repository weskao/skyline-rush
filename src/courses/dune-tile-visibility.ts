import type { Object3D } from 'three';

/** Track the exact entered grid interval, not the car's per-frame position.
 * These tiles own their visibility; lighting warm-up restores it after use.
 */
export function createDuneTileVisibility(tiles: readonly Object3D[], tile: number, range: number) {
  let lastLeft=NaN,lastRight=NaN,lastNear=NaN,lastFar=NaN;
  function firstVisibleCentre(world:number,side:-1|1) {
    const index=Math.round((world+range*side)/tile-.5);
    const centre=(index+.5)*tile;
    // Compare with the original strict range test even at an exact boundary.
    return Math.abs(centre-world)<range ? centre : centre-side*tile;
  }
  return (x:number,z:number):void=>{
    const valid=Number.isFinite(x)&&Number.isFinite(z);
    const left=valid?firstVisibleCentre(x,-1):1, right=valid?firstVisibleCentre(x,1):0;
    const near=valid?firstVisibleCentre(z,-1):1, far=valid?firstVisibleCentre(z,1):0;
    if(left===lastLeft&&right===lastRight&&near===lastNear&&far===lastFar)return;
    lastLeft=left;lastRight=right;lastNear=near;lastFar=far;
    for(const mesh of tiles){
      const p=mesh.position, visible=p.x>=left&&p.x<=right&&p.z>=near&&p.z<=far;
      if(mesh.visible!==visible)mesh.visible=visible;
    }
  };
}
