import type * as THREE from 'three';
import { createAuroraEscarpment } from './aurora-escarpment.ts';
import { createCanyonEscarpment } from './canyon-escarpment.ts';
import type { ClassicRoad } from './classic-road-routes.ts';
import { putInstance } from './geometry.ts';
import type { VfxQuality } from './vfx-settings.ts';

/** Select the authored shelf batch or retain the stock cliff look on the other courses. */
export function updateClassicCliffs(
  legacy: THREE.InstancedMesh,
  aurora: ReturnType<typeof createAuroraEscarpment>,
  id: string, route: ClassicRoad, distance: number, quality: VfxQuality, finite: boolean,
  position: (s:number,x:number,y:number,origin:number)=>number[],
  backdropOffset: (s:number,lateral:number)=>number,
  canyon: ReturnType<typeof createCanyonEscarpment>,
  surfaceQuality = quality, finishCliff = false,
): void {
  const bespoke = id === 'aurora' && finite;
  if (bespoke) aurora.update(route,distance,quality,surfaceQuality); else aurora.hide();
  const canyonAuthored = id === 'canyon' && finite;
  if (canyonAuthored) canyon.update(route,distance,quality,surfaceQuality,finishCliff&&surfaceQuality!=='low'); else canyon.hide();
  legacy.visible = (id === 'canyon' && !canyonAuthored) || (id === 'aurora' && !bespoke);
  if (!legacy.visible) return;
  legacy.count = quality === 'low' ? 20 : 40;
  for (let i=0;i<legacy.count;i++) {
    const s = Math.floor(distance/75)*75+Math.floor(i/2)*75;
    const lane = (i%2 ? 1 : -1)*(38+i%4*10);
    const [x,y,z] = position(s,backdropOffset(s,lane),15,distance);
    putInstance(legacy,i,x,y,z,28,50+i%5*10,40,i);
  }
  legacy.instanceMatrix.needsUpdate = true;
}

export function createClassicCliffs(scene: THREE.Scene) {
  const aurora = createAuroraEscarpment(scene), canyon = createCanyonEscarpment(scene);
  return {
    update(legacy: THREE.InstancedMesh, id: string, route: ClassicRoad, distance: number, quality: VfxQuality,
      finite: boolean, position: (s:number,x:number,y:number,origin:number)=>number[],
      backdropOffset: (s:number,lateral:number)=>number, surfaceQuality = quality, finishCliff = false): void {
      updateClassicCliffs(legacy,aurora,id,route,distance,quality,finite,position,backdropOffset,canyon,surfaceQuality,finishCliff);
    },
    dispose(): void { aurora.dispose(); canyon.dispose(); },
  };
}
